"""Research report export endpoints (JSON and CSV)."""

from __future__ import annotations

import json
from typing import Any, Dict, Literal, Optional

from fastapi import APIRouter, Request
from fastapi.responses import Response
from pydantic import BaseModel, Field

from app.services.reports import build_report_payload, report_to_csv

router = APIRouter(prefix="/api/reports", tags=["reports"])


class ReportExportRequest(BaseModel):
    title: str = Field(default="DisasterVision Lab — Research Experiment Report")
    notes: str = Field(default="")
    format: Literal["json", "csv"] = Field(default="json")
    inference_analysis: Optional[Dict[str, Any]] = Field(default=None)


@router.post("/export")
def export_research_report(request: Request, body: ReportExportRequest):
    store = request.app.state.artifact_store
    model_metrics = store.read_artifact("model_metrics.json")
    dataset_summary = store.read_artifact("dataset_summary.json")

    payload = build_report_payload(
        title=body.title,
        notes=body.notes,
        model_metrics=model_metrics,
        dataset_summary=dataset_summary,
        inference_summary=body.inference_analysis,
    )

    if body.format == "csv":
        csv_text = report_to_csv(payload)
        return Response(
            content=csv_text,
            media_type="text/csv; charset=utf-8",
            headers={
                "Content-Disposition": 'attachment; filename="disastervision_report.csv"'
            },
        )

    return Response(
        content=json.dumps(payload, indent=2),
        media_type="application/json; charset=utf-8",
        headers={
            "Content-Disposition": 'attachment; filename="disastervision_report.json"'
        },
    )
