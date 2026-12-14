"""Reproducible analytical artifact pipeline for DisasterVision Lab.

Generates JSON artifacts with full provenance in `backend/app/data/artifacts/`:
- dataset_summary.json
- disaster_distribution.json
- class_distribution.json
- model_metrics.json
- class_metrics.json
- confusion_matrix.json
- error_analysis.json
- sample_index.json
- robustness.json

Usage (verified baseline metadata sync when local xBD files are not mounted):
    python backend/scripts/generate_artifacts.py

Usage (full xBD DataFrame + checkpoint evaluation when local files are mounted):
    python backend/scripts/generate_artifacts.py ^
        --dataframe path/to/xbd_dataframe.csv ^
        --dataset-dir path/to/xbd_root ^
        --checkpoint path/to/quick_unet.pth ^
        --split val
"""

from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd
from PIL import Image

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.config import CLASS_TAXONOMY, get_settings  # noqa: E402
from app.models.unet_resnet import (  # noqa: E402
    EXPECTED_UNET_PARAMETERS,
    load_unet_checkpoint,
)

METRIC_DEFINITIONS: Dict[str, str] = {
    "overall_miou": "Mean Intersection-over-Union averaged across all 5 classes (0: Background through 4: Destroyed).",
    "damage_miou": "Mean Intersection-over-Union averaged across the 4 structural building classes (1: No Damage through 4: Destroyed), excluding Background.",
    "mean_dice": "Mean Dice similarity coefficient (2*TP / (2*TP + FP + FN)) across evaluated classes.",
    "pixel_accuracy": "Ratio of correctly classified pixels to total pixels; sensitive to severe background class dominance.",
}


def _now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def _write_json(path: Path, payload: Dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2), encoding="utf-8")


def _base_provenance(
    *,
    dataset_split: str,
    evaluated_samples: Optional[int],
    image_resolution: str,
    model_checkpoint: str,
    experiment_id: str,
    data_source_status: str,
) -> Dict[str, Any]:
    return {
        "dataset_name": "xBD / xView2",
        "dataset_split": dataset_split,
        "evaluated_samples": evaluated_samples,
        "image_resolution": image_resolution,
        "model_checkpoint": model_checkpoint,
        "experiment_id": experiment_id,
        "generated_at": _now_iso(),
        "data_source_status": data_source_status,
        "metric_definitions": METRIC_DEFINITIONS,
    }


def generate_metadata_artifacts(output_dir: Path) -> None:
    """Emits provenance-tagged artifacts containing only verified project facts."""
    provenance = _base_provenance(
        dataset_split="quick_experiment_dataframe",
        evaluated_samples=None,
        image_resolution="128 × 128 (resized from 1024 × 1024)",
        model_checkpoint="quick_unet.pth",
        experiment_id="preliminary-quick-experiment-v1",
        data_source_status="verified_metadata_only",
    )

    dataset_summary = {
        "provenance": provenance,
        "dataset": "xBD / xView2",
        "dataframe_sample_count": 2799,
        "dataframe_columns": ["disaster", "pre_image", "post_image", "target"],
        "local_samples_available": 0,
        "missing_or_invalid_samples": None,
        "original_image_resolution": "1024 × 1024",
        "model_input_resolution": "128 × 128",
        "classes": [
            {
                "id": c.id,
                "name": c.name,
                "color_hex": c.color_hex,
                "description": c.description,
            }
            for c in CLASS_TAXONOMY
        ],
        "notes": (
            "The 2,799-sample DataFrame is verified metadata. Local xBD imagery and target masks "
            "are not mounted in this environment; configure DISASTERVISION_DATAFRAME_PATH and "
            "DISASTERVISION_DATASET_DIR and re-run generate_artifacts.py to compute full distributions."
        ),
    }

    disaster_distribution = {
        "provenance": provenance,
        "available": False,
        "reason": "Local xBD DataFrame CSV/Parquet is not mounted; per-disaster sample counts are not fabricated.",
        "disasters": [],
    }

    class_distribution = {
        "provenance": provenance,
        "available": False,
        "reason": "Local target mask files are not mounted; pixel ratios and per-class occurrence require scanning real targets.",
        "total_pixels": None,
        "background_pixel_pct": None,
        "damage_pixel_pct": None,
        "classes": [
            {
                "id": c.id,
                "name": c.name,
                "color_hex": c.color_hex,
                "pixel_count": None,
                "pixel_percentage": None,
                "sample_occurrence_count": None,
            }
            for c in CLASS_TAXONOMY
        ],
    }

    model_metrics = {
        "provenance": provenance,
        "is_preliminary": True,
        "always_background_baseline_accuracy": 0.973,
        "accuracy_paradox_note": (
            "U-Net achieved 94.4% pixel accuracy while an always-background baseline achieved 97.3%, "
            "demonstrating that overall pixel accuracy is misleading under severe background dominance."
        ),
        "models": [
            {
                "id": "unet-resnet",
                "name": "U-Net",
                "display_name": "U-Net (ResNet encoder)",
                "encoder": "ResNet-based encoder",
                "architecture_family": "U-Net",
                "parameters": EXPECTED_UNET_PARAMETERS,
                "input_spec": "Post-disaster RGB image, 128 × 128, 0–1 tensor (no ImageNet normalization)",
                "output_spec": "5 segmentation classes ([1, 5, 128, 128])",
                "supports_pre_post_pair": False,
                "checkpoint_filename": "quick_unet.pth",
                "overall_miou": 0.2164,
                "damage_miou": 0.0339,
                "mean_dice": 0.2430,
                "pixel_accuracy": 0.944,
                "inference_time_ms": None,
                "evaluation_condition": "Preliminary quick experiment (128 × 128 RGB input)",
                "limitations": [
                    "Experimental prototype — not operationally reliable.",
                    "Trained/tested at 128 × 128 downsampled resolution from 1024 × 1024 tiles.",
                    "Low Damage mIoU (0.0339) due to severe background dominance and class imbalance.",
                    "Accepts single post-disaster RGB image only; does not perform pre/post change detection.",
                ],
            },
            {
                "id": "deeplabv3plus",
                "name": "DeepLabV3+",
                "display_name": "DeepLabV3+",
                "encoder": "Experimental backbone",
                "architecture_family": "DeepLabV3+",
                "parameters": None,
                "input_spec": "Post-disaster RGB image, 128 × 128",
                "output_spec": "5 segmentation classes",
                "supports_pre_post_pair": False,
                "checkpoint_filename": None,
                "overall_miou": 0.2134,
                "damage_miou": 0.0318,
                "mean_dice": 0.2391,
                "pixel_accuracy": None,
                "inference_time_ms": None,
                "evaluation_condition": "Preliminary quick experiment (uncontrolled comparative run)",
                "limitations": [
                    "Preliminary comparative experiment only; checkpoint not packaged for live inference.",
                    "Requires controlled validation parity before formal benchmarking.",
                ],
            },
            {
                "id": "segformer-b0",
                "name": "SegFormer-B0",
                "display_name": "SegFormer-B0",
                "encoder": "Mix Transformer (MiT-B0)",
                "architecture_family": "SegFormer",
                "parameters": None,
                "input_spec": "Post-disaster RGB image, 128 × 128",
                "output_spec": "5 segmentation classes",
                "supports_pre_post_pair": False,
                "checkpoint_filename": None,
                "overall_miou": 0.2101,
                "damage_miou": 0.0301,
                "mean_dice": 0.2359,
                "pixel_accuracy": None,
                "inference_time_ms": None,
                "evaluation_condition": "Preliminary quick experiment (uncontrolled comparative run)",
                "limitations": [
                    "Preliminary comparative experiment only; checkpoint not packaged for live inference.",
                    "Requires controlled validation parity before formal benchmarking.",
                ],
            },
            {
                "id": "siamese-unet",
                "name": "Siamese U-Net",
                "display_name": "Siamese U-Net",
                "encoder": "Siamese dual-branch encoder",
                "architecture_family": "Siamese U-Net",
                "parameters": None,
                "input_spec": "Pre-disaster + Post-disaster RGB image pair (future extension)",
                "output_spec": "5 segmentation classes",
                "supports_pre_post_pair": True,
                "checkpoint_filename": None,
                "overall_miou": 0.1570,
                "damage_miou": 0.0207,
                "mean_dice": 0.1956,
                "pixel_accuracy": None,
                "inference_time_ms": None,
                "evaluation_condition": "Preliminary quick experiment (uncontrolled comparative run)",
                "limitations": [
                    "Preliminary comparative experiment only; paired-input checkpoint not mounted.",
                    "Lowest preliminary Damage mIoU (0.0207); requires further tuning and alignment checks.",
                ],
            },
        ],
    }

    class_metrics = {
        "provenance": provenance,
        "available": False,
        "reason": "Per-class IoU, Dice, Precision, and Recall require running a reproducible validation pass over real xBD targets.",
        "classes": [
            {
                "id": c.id,
                "name": c.name,
                "color_hex": c.color_hex,
                "iou": None,
                "dice": None,
                "precision": None,
                "recall": None,
                "pixel_frequency": None,
            }
            for c in CLASS_TAXONOMY
        ],
    }

    confusion_matrix = {
        "provenance": provenance,
        "available": False,
        "reason": "Confusion matrix requires pixel-level predictions against ground-truth target masks.",
        "labels": [c.name for c in CLASS_TAXONOMY],
        "matrix": [],
    }

    error_analysis = {
        "provenance": provenance,
        "available": False,
        "reason": "Sample-level false-positive/false-negative counts and difficult samples require an evaluated validation run.",
        "false_positive_by_class": [],
        "false_negative_by_class": [],
        "difficult_samples": [],
    }

    sample_index = {
        "provenance": provenance,
        "available": False,
        "dataframe_sample_count": 2799,
        "local_samples_count": 0,
        "samples": [],
    }

    robustness = {
        "provenance": provenance,
        "available": False,
        "reason": "Batch perturbation measurements require a mounted checkpoint and validation samples. Interactive single-image perturbation testing is available in /robustness when quick_unet.pth is mounted.",
        "experiments": [],
    }

    _write_json(output_dir / "dataset_summary.json", dataset_summary)
    _write_json(output_dir / "disaster_distribution.json", disaster_distribution)
    _write_json(output_dir / "class_distribution.json", class_distribution)
    _write_json(output_dir / "model_metrics.json", model_metrics)
    _write_json(output_dir / "class_metrics.json", class_metrics)
    _write_json(output_dir / "confusion_matrix.json", confusion_matrix)
    _write_json(output_dir / "error_analysis.json", error_analysis)
    _write_json(output_dir / "sample_index.json", sample_index)
    _write_json(output_dir / "robustness.json", robustness)


def generate_full_dataset_artifacts(
    *,
    dataframe_path: Path,
    dataset_dir: Path,
    output_dir: Path,
    checkpoint_path: Optional[Path],
    split_name: str,
    input_size: int = 128,
) -> None:
    """Computes real dataset statistics and (if checkpoint provided) PyTorch validation artifacts."""
    import torch

    if dataframe_path.suffix.lower() == ".parquet":
        df = pd.read_parquet(dataframe_path)
    else:
        df = pd.read_csv(dataframe_path)

    required_cols = {"disaster", "pre_image", "post_image", "target"}
    missing_cols = required_cols - set(df.columns)
    if missing_cols:
        raise ValueError(f"DataFrame missing required columns: {sorted(missing_cols)}")

    # Start from verified baseline metadata so model registry descriptions remain consistent
    generate_metadata_artifacts(output_dir)

    total_rows = len(df)
    disaster_counts: Dict[str, int] = {}
    class_pixel_totals = np.zeros(5, dtype=np.int64)
    class_sample_occurrence = np.zeros(5, dtype=np.int64)
    missing_or_invalid: List[Dict[str, str]] = []
    sample_records: List[Dict[str, Any]] = []
    image_dimensions: Dict[str, int] = {}

    conf_mat = np.zeros((5, 5), dtype=np.int64)
    difficult_samples: List[Dict[str, Any]] = []

    loaded_state = (
        load_unet_checkpoint(checkpoint_path) if checkpoint_path else None
    )
    can_eval = bool(loaded_state and loaded_state.inference_ready and loaded_state.model)

    for idx, row in df.iterrows():
        disaster = str(row["disaster"])
        pre_rel = str(row["pre_image"])
        post_rel = str(row["post_image"])
        target_rel = str(row["target"])

        pre_path = dataset_dir / pre_rel
        post_path = dataset_dir / post_rel
        target_path = dataset_dir / target_rel

        if not (pre_path.exists() and post_path.exists() and target_path.exists()):
            missing_or_invalid.append(
                {
                    "sample_id": f"sample-{idx}",
                    "disaster": disaster,
                    "reason": "One or more referenced files (pre_image, post_image, target) missing on disk.",
                }
            )
            continue

        try:
            with Image.open(post_path) as post_img, Image.open(target_path) as tgt_img:
                width, height = post_img.size
                dim_key = f"{width} × {height}"
                image_dimensions[dim_key] = image_dimensions.get(dim_key, 0) + 1

                tgt_arr = np.asarray(tgt_img.resize((input_size, input_size), Image.NEAREST))
                if tgt_arr.ndim == 3:
                    tgt_arr = tgt_arr[:, :, 0]
                tgt_arr = np.clip(tgt_arr, 0, 4).astype(np.int64)

                counts = np.bincount(tgt_arr.ravel(), minlength=5)
                class_pixel_totals += counts
                class_sample_occurrence += (counts > 0).astype(np.int64)
                disaster_counts[disaster] = disaster_counts.get(disaster, 0) + 1

                present_classes = [int(c) for c in range(5) if counts[c] > 0]
                sample_rec: Dict[str, Any] = {
                    "sample_id": f"sample-{idx}",
                    "index": int(idx),
                    "disaster": disaster,
                    "pre_image": pre_rel,
                    "post_image": post_rel,
                    "target": target_rel,
                    "width": width,
                    "height": height,
                    "present_classes": present_classes,
                    "class_pixel_counts": {str(c): int(counts[c]) for c in range(5)},
                }

                if can_eval and loaded_state and loaded_state.model is not None:
                    rgb = post_img.convert("RGB").resize(
                        (input_size, input_size), Image.BILINEAR
                    )
                    arr = np.asarray(rgb, dtype=np.float32) / 255.0
                    tensor = (
                        torch.from_numpy(arr)
                        .permute(2, 0, 1)
                        .unsqueeze(0)
                        .to(loaded_state.device)
                    )
                    with torch.inference_mode():
                        logits = loaded_state.model(tensor)
                        pred = torch.argmax(logits, dim=1).squeeze(0).cpu().numpy()

                    pair_idx = tgt_arr.ravel() * 5 + pred.ravel()
                    sample_cm = np.bincount(pair_idx, minlength=25).reshape(5, 5)
                    conf_mat += sample_cm

                    errors = int((pred != tgt_arr).sum())
                    error_rate = float(errors / (input_size * input_size))
                    sample_rec["error_rate"] = round(error_rate, 6)
                    difficult_samples.append(
                        {
                            "sample_id": sample_rec["sample_id"],
                            "disaster": disaster,
                            "error_rate": round(error_rate, 6),
                            "mismatched_pixels": errors,
                            "dominant_ground_truth_class": int(np.argmax(counts)),
                        }
                    )

                sample_records.append(sample_rec)
        except Exception as exc:
            missing_or_invalid.append(
                {
                    "sample_id": f"sample-{idx}",
                    "disaster": disaster,
                    "reason": f"Failed reading image/mask: {exc}",
                }
            )

    valid_count = len(sample_records)
    provenance = _base_provenance(
        dataset_split=split_name,
        evaluated_samples=valid_count,
        image_resolution=f"{input_size} × {input_size}",
        model_checkpoint=checkpoint_path.name if checkpoint_path else "none",
        experiment_id=f"artifact-run-{split_name}",
        data_source_status=(
            "local_dataset_and_checkpoint_evaluated"
            if can_eval
            else "local_dataset_scanned"
        ),
    )

    # Update dataset summary, disaster distribution, class distribution, sample index
    dataset_summary = json.loads(
        (output_dir / "dataset_summary.json").read_text(encoding="utf-8")
    )
    dataset_summary["provenance"] = provenance
    dataset_summary["dataframe_sample_count"] = total_rows
    dataset_summary["local_samples_available"] = valid_count
    dataset_summary["missing_or_invalid_samples"] = len(missing_or_invalid)
    dataset_summary["missing_sample_details"] = missing_or_invalid[:50]
    dataset_summary["observed_image_dimensions"] = image_dimensions
    _write_json(output_dir / "dataset_summary.json", dataset_summary)

    _write_json(
        output_dir / "disaster_distribution.json",
        {
            "provenance": provenance,
            "available": True,
            "disasters": [
                {"disaster": k, "sample_count": v}
                for k, v in sorted(
                    disaster_counts.items(), key=lambda kv: (-kv[1], kv[0])
                )
            ],
        },
    )

    total_pixels = int(class_pixel_totals.sum())
    bg_pct = (
        round(float(class_pixel_totals[0] / total_pixels * 100.0), 4)
        if total_pixels
        else 0.0
    )
    dmg_pct = (
        round(float(class_pixel_totals[1:].sum() / total_pixels * 100.0), 4)
        if total_pixels
        else 0.0
    )
    _write_json(
        output_dir / "class_distribution.json",
        {
            "provenance": provenance,
            "available": True,
            "total_pixels": total_pixels,
            "background_pixel_pct": bg_pct,
            "damage_pixel_pct": dmg_pct,
            "classes": [
                {
                    "id": c.id,
                    "name": c.name,
                    "color_hex": c.color_hex,
                    "pixel_count": int(class_pixel_totals[c.id]),
                    "pixel_percentage": (
                        round(float(class_pixel_totals[c.id] / total_pixels * 100.0), 4)
                        if total_pixels
                        else 0.0
                    ),
                    "sample_occurrence_count": int(class_sample_occurrence[c.id]),
                }
                for c in CLASS_TAXONOMY
            ],
        },
    )

    _write_json(
        output_dir / "sample_index.json",
        {
            "provenance": provenance,
            "available": True,
            "dataframe_sample_count": total_rows,
            "local_samples_count": valid_count,
            "samples": sample_records,
        },
    )

    if can_eval and total_pixels > 0:
        tp = np.diag(conf_mat).astype(np.float64)
        fp = conf_mat.sum(axis=0).astype(np.float64) - tp
        fn = conf_mat.sum(axis=1).astype(np.float64) - tp

        iou_denom = tp + fp + fn
        dice_denom = 2 * tp + fp + fn
        prec_denom = tp + fp
        rec_denom = tp + fn

        iou = np.divide(tp, iou_denom, out=np.zeros_like(tp), where=iou_denom > 0)
        dice = np.divide(2 * tp, dice_denom, out=np.zeros_like(tp), where=dice_denom > 0)
        precision = np.divide(tp, prec_denom, out=np.zeros_like(tp), where=prec_denom > 0)
        recall = np.divide(tp, rec_denom, out=np.zeros_like(tp), where=rec_denom > 0)

        _write_json(
            output_dir / "class_metrics.json",
            {
                "provenance": provenance,
                "available": True,
                "overall_miou": round(float(iou.mean()), 4),
                "damage_miou": round(float(iou[1:].mean()), 4),
                "mean_dice": round(float(dice.mean()), 4),
                "pixel_accuracy": round(float(tp.sum() / conf_mat.sum()), 4),
                "classes": [
                    {
                        "id": c.id,
                        "name": c.name,
                        "color_hex": c.color_hex,
                        "iou": round(float(iou[c.id]), 4),
                        "dice": round(float(dice[c.id]), 4),
                        "precision": round(float(precision[c.id]), 4),
                        "recall": round(float(recall[c.id]), 4),
                        "pixel_frequency": round(
                            float(class_pixel_totals[c.id] / total_pixels), 6
                        ),
                    }
                    for c in CLASS_TAXONOMY
                ],
            },
        )

        _write_json(
            output_dir / "confusion_matrix.json",
            {
                "provenance": provenance,
                "available": True,
                "labels": [c.name for c in CLASS_TAXONOMY],
                "matrix": conf_mat.tolist(),
            },
        )

        difficult_samples.sort(key=lambda item: item["error_rate"], reverse=True)
        _write_json(
            output_dir / "error_analysis.json",
            {
                "provenance": provenance,
                "available": True,
                "false_positive_by_class": [
                    {"id": c.id, "name": c.name, "false_positive_pixels": int(fp[c.id])}
                    for c in CLASS_TAXONOMY
                ],
                "false_negative_by_class": [
                    {"id": c.id, "name": c.name, "false_negative_pixels": int(fn[c.id])}
                    for c in CLASS_TAXONOMY
                ],
                "difficult_samples": difficult_samples[:50],
            },
        )


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Generate provenance-tracked JSON artifacts for DisasterVision Lab."
    )
    parser.add_argument("--dataframe", type=Path, default=None)
    parser.add_argument("--dataset-dir", type=Path, default=None)
    parser.add_argument("--checkpoint", type=Path, default=None)
    parser.add_argument("--output-dir", type=Path, default=None)
    parser.add_argument("--split", type=str, default="validation")
    args = parser.parse_args()

    settings = get_settings()
    output_dir = args.output_dir or settings.artifacts_dir
    dataframe_path = args.dataframe or settings.dataframe_path
    dataset_dir = args.dataset_dir or settings.dataset_dir
    checkpoint_path = args.checkpoint or (
        settings.checkpoint_path if settings.checkpoint_path.exists() else None
    )

    if dataframe_path and dataset_dir and dataframe_path.exists() and dataset_dir.exists():
        generate_full_dataset_artifacts(
            dataframe_path=dataframe_path,
            dataset_dir=dataset_dir,
            output_dir=output_dir,
            checkpoint_path=checkpoint_path,
            split_name=args.split,
            input_size=settings.input_size,
        )
        print(f"Generated full evaluation & dataset artifacts in {output_dir}")
    else:
        generate_metadata_artifacts(output_dir)
        print(f"Generated verified-metadata artifacts in {output_dir}")


if __name__ == "__main__":
    main()
