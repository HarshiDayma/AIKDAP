"""UCI Machine Learning Repository — free, keyless public API
(archive.ics.uci.edu/api), the same one backing the official `ucimlrepo`
Python client.

The list endpoint (`/api/datasets/list`) returns only `{id, name}`, so the
real fields (rows, features, task, license doi...) come from one detail call
per candidate (`/api/dataset?id=`), bounded the same way the HuggingFace
client bounds its enrichment calls.
"""

from __future__ import annotations

import asyncio
from typing import Any

from app.core.config import Settings
from app.integrations.base import SourceIntegration
from app.integrations.schemas import RawDataset

_ENRICH_LIMIT = 10


class UciClient(SourceIntegration[RawDataset]):
    source_name = "uci"
    result_type = RawDataset

    def __init__(self, settings: Settings, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        self._base_url = settings.UCI_API_URL

    async def _fetch(self, query: str, limit: int, **kwargs: Any) -> list[RawDataset]:
        listing = await self._http.get_json(
            f"{self._base_url}/datasets/list",
            source=self.source_name,
            params={"search": query},
        )
        entries = (listing or {}).get("data") or []
        if not isinstance(entries, list):
            return []

        candidates = [e for e in entries[:_ENRICH_LIMIT] if e.get("id") is not None]
        details = await asyncio.gather(
            *[self._fetch_detail(e["id"]) for e in candidates],
            return_exceptions=True,
        )

        datasets: list[RawDataset] = []
        for detail in details:
            if not isinstance(detail, dict):
                continue
            data = (detail or {}).get("data") or {}
            name = data.get("name")
            dataset_id = data.get("uci_id")
            if not name or dataset_id is None:
                continue

            tasks = data.get("tasks") or []
            characteristics = data.get("characteristics") or []

            datasets.append(
                RawDataset(
                    name=name,
                    provider="UCI ML Repository",
                    description=(data.get("abstract") or "").strip(),
                    url=data.get("repository_url") or f"https://archive.ics.uci.edu/dataset/{dataset_id}",
                    download_url=data.get("data_url"),
                    task_type=tasks[0] if tasks else None,
                    license="CC BY 4.0",
                    rows=_safe_int(data.get("num_instances")),
                    columns=_safe_int(data.get("num_features")),
                    features=[v.get("name", "") for v in (data.get("variables") or [])][:12],
                    formats=characteristics,
                    popularity=_safe_int(data.get("num_citations")) or 0,
                    modality=data.get("area"),
                    last_updated=data.get("last_updated"),
                )
            )

        return datasets[:limit]

    async def _fetch_detail(self, dataset_id: int) -> dict[str, Any]:
        return await self._http.get_json(
            f"{self._base_url}/dataset",
            source=self.source_name,
            params={"id": dataset_id},
        )


def _safe_int(value: Any) -> int | None:
    try:
        return int(value) if value is not None else None
    except (TypeError, ValueError):
        return None
