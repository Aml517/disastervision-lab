"""FastAPI application entrypoint for DisasterVision Lab."""

from __future__ import annotations

from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import Settings, get_settings
from app.models.unet_resnet import load_unet_checkpoint
from app.routers import analysis, dataset, health, inference, models, reports
from app.services.artifacts import ArtifactStore


def create_app(custom_settings: Optional[Settings] = None) -> FastAPI:
    settings = custom_settings or get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.settings = settings
        app.state.artifact_store = ArtifactStore(settings)
        app.state.model_state = load_unet_checkpoint(settings.checkpoint_path)
        yield

    app = FastAPI(
        title="DisasterVision Lab API",
        description="FastAPI inference and analytical artifact backend for xBD satellite damage segmentation.",
        version="0.2.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(health.router)
    app.include_router(dataset.router)
    app.include_router(models.router)
    app.include_router(inference.router)
    app.include_router(analysis.router)
    app.include_router(reports.router)

    return app


app = create_app()
