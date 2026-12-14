"""Environment configuration and canonical domain constants for DisasterVision Lab."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from typing import Tuple

BACKEND_ROOT = Path(__file__).resolve().parent.parent


@dataclass(frozen=True)
class DamageClassSpec:
    id: int
    name: str
    color_hex: str
    rgb: Tuple[int, int, int]
    description: str


CLASS_TAXONOMY: Tuple[DamageClassSpec, ...] = (
    DamageClassSpec(
        id=0,
        name="Background",
        color_hex="#475569",
        rgb=(71, 85, 105),
        description="Non-building terrain, roads, vegetation, and unmasked background pixels.",
    ),
    DamageClassSpec(
        id=1,
        name="No Damage",
        color_hex="#14b8a6",
        rgb=(20, 184, 166),
        description="Intact building footprints with no observable structural degradation.",
    ),
    DamageClassSpec(
        id=2,
        name="Minor Damage",
        color_hex="#06b6d4",
        rgb=(6, 182, 212),
        description="Structures showing localized roof or exterior surface damage.",
    ),
    DamageClassSpec(
        id=3,
        name="Major Damage",
        color_hex="#f59e0b",
        rgb=(245, 158, 11),
        description="Buildings exhibiting partial collapse or severe structural compromise.",
    ),
    DamageClassSpec(
        id=4,
        name="Destroyed",
        color_hex="#ef4444",
        rgb=(239, 68, 68),
        description="Completely collapsed or obliterated building footprints.",
    ),
)

CLASS_ID_TO_SPEC = {spec.id: spec for spec in CLASS_TAXONOMY}


@dataclass(frozen=True)
class Settings:
    checkpoint_path: Path
    dataset_dir: Path | None
    dataframe_path: Path | None
    artifacts_dir: Path
    cors_origins: Tuple[str, ...]
    max_upload_bytes: int
    input_size: int = 128

    @classmethod
    def from_env(cls) -> "Settings":
        checkpoint_raw = os.environ.get(
            "DISASTERVISION_CHECKPOINT_PATH",
            str(BACKEND_ROOT / "checkpoints" / "quick_unet.pth"),
        )
        checkpoint_path = Path(checkpoint_raw)
        if not checkpoint_path.is_absolute():
            checkpoint_path = (BACKEND_ROOT / checkpoint_path).resolve()

        dataset_raw = os.environ.get("DISASTERVISION_DATASET_DIR", "").strip()
        dataset_dir = Path(dataset_raw).resolve() if dataset_raw else None

        dataframe_raw = os.environ.get("DISASTERVISION_DATAFRAME_PATH", "").strip()
        dataframe_path = Path(dataframe_raw).resolve() if dataframe_raw else None

        artifacts_raw = os.environ.get(
            "DISASTERVISION_ARTIFACTS_DIR",
            str(BACKEND_ROOT / "app" / "data" / "artifacts"),
        )
        artifacts_dir = Path(artifacts_raw)
        if not artifacts_dir.is_absolute():
            artifacts_dir = (BACKEND_ROOT / artifacts_dir).resolve()

        cors_raw = os.environ.get(
            "DISASTERVISION_CORS_ORIGINS",
            "http://localhost:3000,http://127.0.0.1:3000",
        )
        cors_origins = tuple(
            origin.strip() for origin in cors_raw.split(",") if origin.strip()
        )

        max_mb = int(os.environ.get("DISASTERVISION_MAX_UPLOAD_MB", "20"))
        input_size = int(os.environ.get("DISASTERVISION_INPUT_SIZE", "128"))

        return cls(
            checkpoint_path=checkpoint_path,
            dataset_dir=dataset_dir,
            dataframe_path=dataframe_path,
            artifacts_dir=artifacts_dir,
            cors_origins=cors_origins,
            max_upload_bytes=max_mb * 1024 * 1024,
            input_size=input_size,
        )


def get_settings() -> Settings:
    return Settings.from_env()
