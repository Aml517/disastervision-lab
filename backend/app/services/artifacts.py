"""Artifact loading and local xBD DataFrame query service."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional

from app.config import Settings


class ArtifactStore:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def read_artifact(self, filename: str) -> Dict[str, Any]:
        path = self.settings.artifacts_dir / filename
        if not path.exists():
            return {
                "available": False,
                "reason": f"Artifact '{filename}' has not been generated yet. Run backend/scripts/generate_artifacts.py.",
            }
        return json.loads(path.read_text(encoding="utf-8"))

    def query_samples(
        self,
        *,
        search: Optional[str] = None,
        disaster: Optional[str] = None,
        damage_class: Optional[int] = None,
        page: int = 1,
        page_size: int = 12,
    ) -> Dict[str, Any]:
        index_data = self.read_artifact("sample_index.json")
        samples: List[Dict[str, Any]] = index_data.get("samples", [])

        if not index_data.get("available"):
            return {
                "provenance": index_data.get("provenance"),
                "available": False,
                "dataframe_sample_count": index_data.get("dataframe_sample_count", 2799),
                "local_samples_count": 0,
                "total_filtered": 0,
                "page": page,
                "page_size": page_size,
                "items": [],
                "reason": (
                    "Local xBD imagery and DataFrame are not mounted. Set "
                    "DISASTERVISION_DATAFRAME_PATH and DISASTERVISION_DATASET_DIR and run "
                    "backend/scripts/generate_artifacts.py to browse real samples."
                ),
            }

        filtered = samples
        if disaster and disaster != "all":
            filtered = [s for s in filtered if s.get("disaster") == disaster]
        if damage_class is not None:
            filtered = [
                s
                for s in filtered
                if damage_class in s.get("present_classes", [])
            ]
        if search:
            q = search.strip().lower()
            filtered = [
                s
                for s in filtered
                if q in str(s.get("sample_id", "")).lower()
                or q in str(s.get("disaster", "")).lower()
                or q in str(s.get("post_image", "")).lower()
            ]

        total = len(filtered)
        start = max(0, (page - 1) * page_size)
        end = start + page_size

        return {
            "provenance": index_data.get("provenance"),
            "available": True,
            "dataframe_sample_count": index_data.get("dataframe_sample_count", total),
            "local_samples_count": index_data.get("local_samples_count", len(samples)),
            "total_filtered": total,
            "page": page,
            "page_size": page_size,
            "items": filtered[start:end],
        }

    def get_sample(self, sample_id: str) -> Optional[Dict[str, Any]]:
        index_data = self.read_artifact("sample_index.json")
        for sample in index_data.get("samples", []):
            if sample.get("sample_id") == sample_id:
                return sample
        return None

    def resolve_sample_media_path(
        self, sample_id: str, kind: str
    ) -> Optional[Path]:
        if not self.settings.dataset_dir:
            return None
        sample = self.get_sample(sample_id)
        if not sample:
            return None
        field_map = {
            "pre": "pre_image",
            "post": "post_image",
            "target": "target",
        }
        rel = sample.get(field_map.get(kind, ""))
        if not rel:
            return None
        candidate = (self.settings.dataset_dir / str(rel)).resolve()
        # Prevent path traversal outside dataset_dir
        try:
            candidate.relative_to(self.settings.dataset_dir.resolve())
        except ValueError:
            return None
        return candidate if candidate.exists() else None
