"""Automated API, PyTorch inference, and artifact-pipeline tests for DisasterVision Lab."""

from __future__ import annotations

import io
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
import pytest
import torch
from fastapi.testclient import TestClient
from PIL import Image

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402
from app.models.unet_resnet import EXPECTED_UNET_PARAMETERS, ResNet34UNet  # noqa: E402
from scripts.generate_artifacts import (  # noqa: E402
    generate_full_dataset_artifacts,
    generate_metadata_artifacts,
)


def _make_png_bytes(width: int = 256, height: int = 256, mode: str = "RGB") -> bytes:
    arr = np.full((height, width, 3), 120, dtype=np.uint8) if mode == "RGB" else np.zeros((height, width), dtype=np.uint8)
    img = Image.fromarray(arr, mode=mode)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


@pytest.fixture()
def unmounted_client(tmp_path: Path) -> TestClient:
    artifacts_dir = tmp_path / "artifacts"
    generate_metadata_artifacts(artifacts_dir)
    settings = Settings(
        checkpoint_path=tmp_path / "missing_quick_unet.pth",
        dataset_dir=None,
        dataframe_path=None,
        artifacts_dir=artifacts_dir,
        cors_origins=("http://localhost:3000",),
        max_upload_bytes=1 * 1024 * 1024,
        input_size=128,
    )
    app = create_app(settings)
    with TestClient(app) as client:
        yield client


@pytest.fixture()
def mounted_client(tmp_path: Path) -> TestClient:
    artifacts_dir = tmp_path / "artifacts"
    generate_metadata_artifacts(artifacts_dir)
    ckpt_path = tmp_path / "quick_unet.pth"
    model = ResNet34UNet(num_classes=5)
    assert sum(p.numel() for p in model.parameters()) == EXPECTED_UNET_PARAMETERS
    torch.save(model.state_dict(), ckpt_path)

    settings = Settings(
        checkpoint_path=ckpt_path,
        dataset_dir=None,
        dataframe_path=None,
        artifacts_dir=artifacts_dir,
        cors_origins=("http://localhost:3000",),
        max_upload_bytes=2 * 1024 * 1024,
        input_size=128,
    )
    app = create_app(settings)
    with TestClient(app) as client:
        yield client


def test_health_unmounted_checkpoint(unmounted_client: TestClient) -> None:
    res = unmounted_client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["checkpoint"]["available"] is False
    assert body["checkpoint"]["inference_ready"] is False


def test_dataset_and_models_metadata(unmounted_client: TestClient) -> None:
    ds = unmounted_client.get("/api/dataset/summary")
    assert ds.status_code == 200
    ds_body = ds.json()
    assert ds_body["summary"]["dataframe_sample_count"] == 2799
    assert len(ds_body["summary"]["classes"]) == 5

    models = unmounted_client.get("/api/models")
    assert models.status_code == 200
    items = models.json()["models"]
    assert len(items) == 4
    unet = next(m for m in items if m["id"] == "unet-resnet")
    assert unet["parameters"] == 24436949
    assert unet["overall_miou"] == 0.2164
    assert unet["inference_ready"] is False

    missing = unmounted_client.get("/api/models/unknown-model")
    assert missing.status_code == 404


def test_inference_blocks_when_checkpoint_missing(unmounted_client: TestClient) -> None:
    res = unmounted_client.post(
        "/api/inference/segment",
        files={"file": ("sample.png", _make_png_bytes(128, 128), "image/png")},
        data={"model_id": "unet-resnet"},
    )
    assert res.status_code == 503
    assert res.json()["detail"]["code"] == "CHECKPOINT_UNAVAILABLE"


def test_inference_validation_errors(mounted_client: TestClient) -> None:
    empty_res = mounted_client.post(
        "/api/inference/segment",
        files={"file": ("empty.png", b"", "image/png")},
    )
    assert empty_res.status_code == 400

    corrupt_res = mounted_client.post(
        "/api/inference/segment",
        files={"file": ("bad.png", b"not-an-image", "image/png")},
    )
    assert corrupt_res.status_code == 422

    oversized_res = mounted_client.post(
        "/api/inference/segment",
        files={"file": ("huge.png", b"0" * (2 * 1024 * 1024 + 10), "image/png")},
    )
    assert oversized_res.status_code == 413

    unsupported_model = mounted_client.post(
        "/api/inference/segment",
        files={"file": ("ok.png", _make_png_bytes(128, 128), "image/png")},
        data={"model_id": "segformer-b0"},
    )
    assert unsupported_model.status_code == 400


def test_inference_and_robustness_with_verified_checkpoint(mounted_client: TestClient) -> None:
    health = mounted_client.get("/api/health").json()
    assert health["checkpoint"]["inference_ready"] is True

    img_bytes = _make_png_bytes(1024, 1024, "RGB")
    res = mounted_client.post(
        "/api/inference/segment",
        files={"file": ("tile_1024.png", img_bytes, "image/png")},
        data={"model_id": "unet-resnet"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["original_dimensions"] == {"width": 1024, "height": 1024}
    assert body["model_input_dimensions"] == {"width": 128, "height": 128}
    assert body["output_shape"] == [1, 5, 128, 128]
    assert body["statistics"]["total_pixels"] == 128 * 128
    assert sum(c["pixel_count"] for c in body["statistics"]["classes"]) == 128 * 128
    assert len(body["mask_matrix"]) == 128
    assert len(body["mask_matrix"][0]) == 128
    assert body["input_png_b64"]
    assert body["mask_png_b64"]
    assert body["overlay_png_b64"]

    rob = mounted_client.post(
        "/api/inference/robustness",
        files={"file": ("tile_1024.png", img_bytes, "image/png")},
    )
    assert rob.status_code == 200
    rob_body = rob.json()
    assert len(rob_body["perturbations"]) == 5
    for p in rob_body["perturbations"]:
        assert 0.0 <= p["pixel_agreement_with_baseline_pct"] <= 100.0
        assert p["inference_time_ms"] >= 0.0


def test_class_statistics_analyzer_and_report_export(unmounted_client: TestClient) -> None:
    mask = np.zeros((10, 10), dtype=np.uint8)
    mask[0:2, :] = 1  # 20 No Damage
    mask[2:3, :] = 2  # 10 Minor Damage
    mask[3:4, :] = 3  # 10 Major Damage
    mask[4:5, :] = 4  # 10 Destroyed
    img = Image.fromarray(mask, mode="L")
    buf = io.BytesIO()
    img.save(buf, format="PNG")

    res = unmounted_client.post(
        "/api/analysis/class-statistics",
        files={"file": ("mask.png", buf.getvalue(), "image/png")},
    )
    assert res.status_code == 200
    stats = res.json()["statistics"]
    assert stats["total_pixels"] == 100
    assert stats["background_pixel_pct"] == 50.0
    assert stats["damage_pixel_pct"] == 50.0
    assert stats["classes"][1]["pixel_count"] == 20

    # Report exports
    json_rep = unmounted_client.post(
        "/api/reports/export",
        json={"title": "Test Report", "notes": "Verify", "format": "json"},
    )
    assert json_rep.status_code == 200
    rep_data = json.loads(json_rep.text)
    assert rep_data["report_title"] == "Test Report"
    assert len(rep_data["experimental_limitations"]) >= 3

    csv_rep = unmounted_client.post(
        "/api/reports/export",
        json={"title": "CSV Report", "notes": "", "format": "csv"},
    )
    assert csv_rep.status_code == 200
    assert "model_benchmark" in csv_rep.text


def test_reproducible_artifact_pipeline_with_local_dataset(tmp_path: Path) -> None:
    ds_dir = tmp_path / "xbd"
    (ds_dir / "images").mkdir(parents=True)
    (ds_dir / "targets").mkdir(parents=True)

    pre = Image.fromarray(np.full((64, 64, 3), 90, dtype=np.uint8), mode="RGB")
    post = Image.fromarray(np.full((64, 64, 3), 140, dtype=np.uint8), mode="RGB")
    tgt_arr = np.zeros((64, 64), dtype=np.uint8)
    tgt_arr[:16, :16] = 4
    tgt = Image.fromarray(tgt_arr, mode="L")

    pre.save(ds_dir / "images" / "pre_0.png")
    post.save(ds_dir / "images" / "post_0.png")
    tgt.save(ds_dir / "targets" / "tgt_0.png")

    df_path = tmp_path / "df.csv"
    pd.DataFrame(
        [
            {
                "disaster": "hurricane-michael",
                "pre_image": "images/pre_0.png",
                "post_image": "images/post_0.png",
                "target": "targets/tgt_0.png",
            }
        ]
    ).to_csv(df_path, index=False)

    ckpt_path = tmp_path / "quick_unet.pth"
    torch.save(ResNet34UNet(num_classes=5).state_dict(), ckpt_path)

    out_dir = tmp_path / "out_artifacts"
    generate_full_dataset_artifacts(
        dataframe_path=df_path,
        dataset_dir=ds_dir,
        output_dir=out_dir,
        checkpoint_path=ckpt_path,
        split_name="test_split",
        input_size=128,
    )

    summary = json.loads((out_dir / "dataset_summary.json").read_text(encoding="utf-8"))
    assert summary["local_samples_available"] == 1
    disasters = json.loads((out_dir / "disaster_distribution.json").read_text(encoding="utf-8"))
    assert disasters["available"] is True
    assert disasters["disasters"][0]["disaster"] == "hurricane-michael"
    cm = json.loads((out_dir / "confusion_matrix.json").read_text(encoding="utf-8"))
    assert cm["available"] is True
    assert len(cm["matrix"]) == 5
