"""Dataset summary, disaster breakdown, sample browser, and media endpoints."""

from __future__ import annotations

from typing import Literal, Optional

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import FileResponse

router = APIRouter(prefix="/api/dataset", tags=["dataset"])


@router.get("/summary")
def get_dataset_summary(request: Request):
    store = request.app.state.artifact_store
    return {
        "summary": store.read_artifact("dataset_summary.json"),
        "class_distribution": store.read_artifact("class_distribution.json"),
    }


@router.get("/disasters")
def get_dataset_disasters(request: Request):
    store = request.app.state.artifact_store
    return store.read_artifact("disaster_distribution.json")


@router.get("/samples")
def list_dataset_samples(
    request: Request,
    search: Optional[str] = Query(default=None),
    disaster: Optional[str] = Query(default=None),
    damage_class: Optional[int] = Query(default=None, ge=0, le=4),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=60),
):
    store = request.app.state.artifact_store
    return store.query_samples(
        search=search,
        disaster=disaster,
        damage_class=damage_class,
        page=page,
        page_size=page_size,
    )


@router.get("/samples/{sample_id}")
def get_dataset_sample(request: Request, sample_id: str):
    store = request.app.state.artifact_store
    sample = store.get_sample(sample_id)
    if not sample:
        raise HTTPException(
            status_code=404,
            detail=f"Sample '{sample_id}' not found in local sample index.",
        )
    return sample


@router.get("/media/{sample_id}/{kind}")
def get_sample_media(
    request: Request,
    sample_id: str,
    kind: Literal["pre", "post", "target"],
):
    store = request.app.state.artifact_store
    path = store.resolve_sample_media_path(sample_id, kind)
    if not path:
        raise HTTPException(
            status_code=404,
            detail=f"Media '{kind}' for sample '{sample_id}' is not available on disk.",
        )
    return FileResponse(path)
