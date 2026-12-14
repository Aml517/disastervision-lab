"""Class statistics analysis endpoint for segmentation masks."""

from __future__ import annotations

from typing import List, Optional

import numpy as np
from fastapi import APIRouter, Body, File, HTTPException, Request, UploadFile
from pydantic import BaseModel

from app.services.inference import (
    compute_mask_statistics,
    validate_and_load_image,
)

router = APIRouter(prefix="/api/analysis", tags=["analysis"])


class MatrixStatsRequest(BaseModel):
    mask_matrix: List[List[int]]


@router.post("/class-statistics")
async def analyze_class_statistics(
    request: Request,
    file: Optional[UploadFile] = File(default=None),
):
    if file is None:
        raise HTTPException(
            status_code=400,
            detail="Provide a PNG/TIFF segmentation mask image under form field 'file'.",
        )
    raw_bytes = await file.read()
    settings = request.app.state.settings
    img = validate_and_load_image(raw_bytes, settings.max_upload_bytes)
    mask_arr = np.asarray(img, dtype=np.int64)
    stats = compute_mask_statistics(mask_arr)
    return {
        "filename": file.filename,
        "measurement_note": "Pixel proportions represent image pixel ratios, not geographic surface area.",
        "statistics": stats,
    }


@router.post("/class-statistics/matrix")
def analyze_matrix_statistics(payload: MatrixStatsRequest = Body(...)):
    if not payload.mask_matrix or not payload.mask_matrix[0]:
        raise HTTPException(status_code=400, detail="mask_matrix cannot be empty.")
    mask_arr = np.asarray(payload.mask_matrix, dtype=np.int64)
    return {
        "measurement_note": "Pixel proportions represent image pixel ratios, not geographic surface area.",
        "statistics": compute_mask_statistics(mask_arr),
    }
