"""Papers with Code — free, keyless public API. Used here for its dataset
catalogue, which links benchmark datasets back to the papers that use them.
"""

from __future__ import annotations

from typing import Any

from app.core.config import Settings
from app.integrations.base import SourceIntegration
from app.integrations.schemas import RawDataset


class PapersWithCodeClient(SourceIntegration[RawDataset]):
    source_name = "paperswithcode"
    result_type = RawDataset

    def __init__(self, settings: Settings, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        self._base_url = settings.PAPERSWITHCODE_API_URL

    async def _fetch(self, query: str, limit: int, **kwargs: Any) -> list[RawDataset]:
        data = await self._http.get_json(
            f"{self._base_url}/datasets/",
            source=self.source_name,
            params={"q": query, "items_per_page": min(limit, 50)},
        )

        results = data.get("results") if isinstance(data, dict) else None
        if not isinstance(results, list):
            return []

        datasets: list[RawDataset] = []
        for entry in results:
            name = entry.get("name") or entry.get("full_name")
            if not name:
                continue

            datasets.append(
                RawDataset(
                    name=name,
                    provider="Papers with Code",
                    description=(entry.get("description") or "").strip()[:600],
                    url=entry.get("url") or f"https://paperswithcode.com/dataset/{entry.get('id', '')}",
                    download_url=entry.get("url"),
                    task_type=_first_task(entry),
                    license=entry.get("license") or None,
                    rows=None,
                    columns=None,
                    features=[],
                    formats=[],
                    popularity=len(entry.get("languages") or []) * 0,  # not exposed; kept explicit
                    modality=_first_modality(entry),
                    last_updated=None,
                )
            )

        return datasets


def _first_task(entry: dict) -> str | None:
    tasks = entry.get("tasks") or []
    if tasks and isinstance(tasks[0], dict):
        return tasks[0].get("name")
    return None


def _first_modality(entry: dict) -> str | None:
    modalities = entry.get("modalities") or entry.get("languages") or []
    return str(modalities[0]) if modalities else None
