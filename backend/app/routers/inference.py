"""PyTorch semantic segmentation inference and perturbation testing endpoints."""

from __future__ import annotations

from fastapi import APIRouter, File, Form, Request, UploadFile

from app.services.inference import (
    run_segmentation_inference,
    run_single_image_robustness,
)

router = APIRouter(prefix="/api/inference", tags=["inference"])


@router.post("/segment")
async def segment_image(
    request: Request,
    file: UploadFile = File(...),
    model_id: str = Form(default="unet-resnet"),
):
    raw_bytes = await file.read()
    settings = request.app.state.settings
    model_state = request.app.state.model_state
    return run_segmentation_inference(
        model_state=model_state,
        raw_bytes=raw_bytes,
        max_upload_bytes=settings.max_upload_bytes,
        input_size=settings.input_size,
        model_id=model_id,
    )


@router.post("/robustness")
async def evaluate_image_robustness(
    request: Request,
    file: UploadFile = File(...),
):
    raw_bytes = await file.read()
    settings = request.app.state.settings
    model_state = request.app.state.model_state
    return run_single_image_robustness(
        model_state=model_state,
        raw_bytes=raw_bytes,
        max_upload_bytes=settings.max_upload_bytes,
        input_size=settings.input_size,
    )
