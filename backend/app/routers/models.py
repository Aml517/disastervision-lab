"""Model registry, benchmark metrics, class metrics, confusion matrix, and error artifacts."""

from __future__ import annotations

from typing import Any, Dict, List

from fastapi import APIRouter, HTTPException, Request

router = APIRouter(prefix="/api/models", tags=["models"])


def _enrich_model_record(model: Dict[str, Any], request: Request) -> Dict[str, Any]:
    model_state = request.app.state.model_state
    is_unet = model.get("id") == "unet-resnet"
    return {
        **model,
        "checkpoint_available": model_state.checkpoint_available if is_unet else False,
        "checkpoint_verified": model_state.checkpoint_verified if is_unet else False,
        "inference_ready": model_state.inference_ready if is_unet else False,
        "registry_status": (
            "Inference-Ready (Verified)"
            if (is_unet and model_state.inference_ready)
            else (
                "Checkpoint Missing"
                if is_unet
                else "Benchmark Metadata Only"
            )
        ),
        "runtime_status_message": (
            model_state.status_message
            if is_unet
            else "Architecture documented from preliminary comparison; checkpoint not packaged for live inference."
        ),
    }


@router.get("")
def list_models(request: Request):
    store = request.app.state.artifact_store
    metrics_artifact = store.read_artifact("model_metrics.json")
    models: List[Dict[str, Any]] = [
        _enrich_model_record(m, request)
        for m in metrics_artifact.get("models", [])
    ]
    return {
        "provenance": metrics_artifact.get("provenance"),
        "is_preliminary": metrics_artifact.get("is_preliminary", True),
        "models": models,
    }


@router.get("/metrics")
def get_all_model_metrics(request: Request):
    store = request.app.state.artifact_store
    model_metrics = store.read_artifact("model_metrics.json")
    return {
        "model_metrics": {
            **model_metrics,
            "models": [
                _enrich_model_record(m, request)
                for m in model_metrics.get("models", [])
            ],
        },
        "class_metrics": store.read_artifact("class_metrics.json"),
        "confusion_matrix": store.read_artifact("confusion_matrix.json"),
        "error_analysis": store.read_artifact("error_analysis.json"),
        "robustness": store.read_artifact("robustness.json"),
    }


@router.get("/{model_id}")
def get_model_detail(request: Request, model_id: str):
    store = request.app.state.artifact_store
    metrics_artifact = store.read_artifact("model_metrics.json")
    for m in metrics_artifact.get("models", []):
        if m.get("id") == model_id:
            return {
                "provenance": metrics_artifact.get("provenance"),
                "model": _enrich_model_record(m, request),
            }
    raise HTTPException(status_code=404, detail=f"Model '{model_id}' not found.")
