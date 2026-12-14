"""Research report serialization in JSON, CSV, and Markdown formats."""

from __future__ import annotations

import csv
import io
from datetime import datetime, timezone
from typing import Any, Dict, Optional

EXPERIMENTAL_LIMITATIONS = [
    "Experimental research model only — not certified or validated for operational disaster response or triage.",
    "U-Net (ResNet encoder) currently evaluates single post-disaster RGB images resized to 128 × 128 from 1024 × 1024 tiles.",
    "Overall pixel accuracy (94.4% vs 97.3% always-background baseline) is misleading due to severe background dominance.",
    "Preliminary multi-architecture metrics come from uncontrolled quick experiments and are not a final benchmark.",
]


def build_report_payload(
    *,
    title: str,
    notes: str,
    model_metrics: Dict[str, Any],
    dataset_summary: Dict[str, Any],
    inference_summary: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    return {
        "report_title": title.strip() or "DisasterVision Lab — Research Experiment Report",
        "generated_at": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
        "researcher_notes": notes.strip(),
        "dataset_summary": {
            "dataset": dataset_summary.get("dataset", "xBD / xView2"),
            "dataframe_sample_count": dataset_summary.get("dataframe_sample_count", 2799),
            "local_samples_available": dataset_summary.get("local_samples_available", 0),
        },
        "model_comparison": model_metrics.get("models", []),
        "accuracy_paradox_note": model_metrics.get("accuracy_paradox_note"),
        "inference_analysis": inference_summary,
        "experimental_limitations": EXPERIMENTAL_LIMITATIONS,
    }


def report_to_csv(payload: Dict[str, Any]) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["section", "key", "value"])
    writer.writerow(["meta", "report_title", payload["report_title"]])
    writer.writerow(["meta", "generated_at", payload["generated_at"]])
    writer.writerow(["dataset", "name", payload["dataset_summary"]["dataset"]])
    writer.writerow(
        ["dataset", "dataframe_sample_count", payload["dataset_summary"]["dataframe_sample_count"]]
    )
    for model in payload.get("model_comparison", []):
        writer.writerow(
            [
                "model_benchmark",
                model.get("display_name", model.get("name")),
                f"overall_mIoU={model.get('overall_miou')}; damage_mIoU={model.get('damage_miou')}; mean_dice={model.get('mean_dice')}",
            ]
        )
    if payload.get("inference_analysis"):
        inf = payload["inference_analysis"]
        for cls in inf.get("classes", []):
            writer.writerow(
                [
                    "inference_class_distribution",
                    cls.get("name"),
                    f"pixels={cls.get('pixel_count')}; pct={cls.get('pixel_percentage')}%",
                ]
            )
    for idx, lim in enumerate(payload.get("experimental_limitations", []), start=1):
        writer.writerow(["limitation", f"L{idx}", lim])
    return buf.getvalue()
