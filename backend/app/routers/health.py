"""Health and environment diagnostics endpoint."""

from __future__ import annotations

from fastapi import APIRouter, Request
import torch

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
def get_health(request: Request):
    model_state = request.app.state.model_state
    settings = request.app.state.settings
    return {
        "status": "ok",
        "service": "DisasterVision Lab API",
        "pytorch_version": torch.__version__,
        "device": model_state.device,
        "checkpoint": {
            "path_name": model_state.checkpoint_path.name,
            "available": model_state.checkpoint_available,
            "verified": model_state.checkpoint_verified,
            "inference_ready": model_state.inference_ready,
            "message": model_state.status_message,
        },
        "dataset": {
            "dataset_dir_configured": bool(
                settings.dataset_dir and settings.dataset_dir.exists()
            ),
            "dataframe_configured": bool(
                settings.dataframe_path and settings.dataframe_path.exists()
            ),
            "artifacts_dir_exists": settings.artifacts_dir.exists(),
        },
    }
