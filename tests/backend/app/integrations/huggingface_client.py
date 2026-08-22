"""HuggingFace Datasets Hub — free, keyless for public dataset metadata.

The list endpoint returns thin records, so the top candidates are enriched with
one detail call each (bounded — see `_ENRICH_LIMIT`) to get description,
license and feature schema.
"""

from __future__ import annotations

import asyncio
from typing import Any

from app.core.config import Settings
from app.integrations.base import SourceIntegration
from app.integrations.schemas import RawDataset

_ENRICH_LIMIT = 8


class HuggingFaceClient(SourceIntegration[RawDataset]):
    source_name = "huggingface"
    result_type = RawDataset

    def __init__(self, settings: Settings, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        self._base_url = settings.HUGGINGFACE_API_URL
        self._token = settings.HUGGINGFACE_TOKEN

    def _headers(self) -> dict[str, str] | None:
        return {"Authorization": f"Bearer {self._token}"} if self._token else None

    async def _fetch(self, query: str, limit: int, **kwargs: Any) -> list[RawDataset]:
        listing = await self._http.get_json(
            f"{self._base_url}/datasets",
            source=self.source_name,
            params={"search": query, "limit": min(limit, 30), "sort": "downloads", "direction": -1},
            headers=self._headers(),
        )
        if not isinstance(listing, list):
            return []

        to_enrich = [entry for entry in listing[:_ENRICH_LIMIT] if entry.get("id")]
        details = await asyncio.gather(
            *[self._fetch_detail(entry["id"]) for entry in to_enrich],
            return_exceptions=True,
        )
        detail_by_id = {
            entry["id"]: detail
            for entry, detail in zip(to_enrich, details)
            if isinstance(detail, dict)
        }

        datasets: list[RawDataset] = []
        for entry in listing:
            dataset_id = entry.get("id")
            if not dataset_id:
                continue
            detail = detail_by_id.get(dataset_id, {})
            card = detail.get("cardData") or {}
            dataset_info = card.get("dataset_info") or {}
            if isinstance(dataset_info, list):  # multi-config datasets report one entry per config
                dataset_info = dataset_info[0] if dataset_info else {}
            features = dataset_info.get("features") or [] if isinstance(dataset_info, dict) else []

            task_categories = card.get("task_categories") or []
            license_tags = [t for t in entry.get("tags", []) if t.startswith("license:")]

            datasets.append(
                RawDataset(
                    name=dataset_id,
                    provider="HuggingFace",
                    description=_clean_description(detail.get("description") or ""),
                    url=f"https://huggingface.co/datasets/{dataset_id}",
                    download_url=f"https://huggingface.co/datasets/{dataset_id}",
                    task_type=task_categories[0] if task_categories else _infer_task(entry.get("tags", [])),
                    license=card.get("license") or (license_tags[0].split(":", 1)[1] if license_tags else None),
                    rows=_estimate_rows(entry.get("tags", [])),
                    columns=len(features) if features else None,
                    features=[f.get("name", "") for f in features if isinstance(f, dict)][:12],
                    formats=[t.split(":", 1)[1] for t in entry.get("tags", []) if t.startswith("format:")],
                    popularity=entry.get("downloads") or 0,
                    modality=_infer_modality(entry.get("tags", [])),
                    last_updated=entry.get("lastModified"),
                )
            )

        return datasets

    async def _fetch_detail(self, dataset_id: str) -> dict[str, Any]:
        return await self._http.get_json(
            f"{self._base_url}/datasets/{dataset_id}",
            source=self.source_name,
            headers=self._headers(),
        )


def _clean_description(text: str) -> str:
    # Dataset cards are markdown headers + prose; keep the first real paragraph.
    lines = [ln.strip() for ln in text.split("\n") if ln.strip() and not ln.strip().startswith("#")]
    return " ".join(lines)[:600] if lines else ""


def _infer_task(tags: list[str]) -> str | None:
    for tag in tags:
        if tag.startswith("task_categories:"):
            return tag.split(":", 1)[1]
    return None


def _infer_modality(tags: list[str]) -> str | None:
    for tag in tags:
        if tag.startswith("modality:"):
            return tag.split(":", 1)[1]
    return None


_SIZE_MIDPOINTS = {
    "n<1K": 500,
    "1K<n<10K": 5_000,
    "10K<n<100K": 50_000,
    "100K<n<1M": 500_000,
    "1M<n<10M": 5_000_000,
    "10M<n<100M": 50_000_000,
    "100M<n<1B": 500_000_000,
}


def _estimate_rows(tags: list[str]) -> int | None:
    for tag in tags:
        if tag.startswith("size_categories:"):
            return _SIZE_MIDPOINTS.get(tag.split(":", 1)[1])
    return None
