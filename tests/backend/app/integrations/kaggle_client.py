"""Kaggle public API — free, requires a Kaggle account's username + API key
(kaggle.com/settings). Without credentials this integration is skipped.
"""

from __future__ import annotations

import base64
from typing import Any

from app.core.config import Settings
from app.integrations.base import SourceIntegration
from app.integrations.schemas import RawDataset


class KaggleClient(SourceIntegration[RawDataset]):
    source_name = "kaggle"
    result_type = RawDataset

    def __init__(self, settings: Settings, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        self._base_url = settings.KAGGLE_API_URL
        self._username = settings.KAGGLE_USERNAME
        self._key = settings.KAGGLE_KEY

    def _auth_header(self) -> dict[str, str] | None:
        if not (self._username and self._key):
            return None
        token = base64.b64encode(f"{self._username}:{self._key}".encode()).decode()
        return {"Authorization": f"Basic {token}"}

    async def _fetch(self, query: str, limit: int, **kwargs: Any) -> list[RawDataset]:
        headers = self._auth_header()
        if not headers:
            return []

        data = await self._http.get_json(
            f"{self._base_url}/datasets/list",
            source=self.source_name,
            params={"search": query, "sortBy": "hottest", "page": 1},
            headers=headers,
        )
        if not isinstance(data, list):
            return []

        datasets: list[RawDataset] = []
        for entry in data[:limit]:
            ref = entry.get("ref")
            if not ref:
                continue
            tags = [t.get("name", "") for t in entry.get("tags", []) or [] if isinstance(t, dict)]

            datasets.append(
                RawDataset(
                    name=entry.get("title") or ref,
                    provider="Kaggle",
                    description=(entry.get("subtitle") or entry.get("description") or "").strip(),
                    url=f"https://www.kaggle.com/datasets/{ref}",
                    download_url=f"https://www.kaggle.com/api/v1/datasets/download/{ref}",
                    task_type=tags[0] if tags else None,
                    license=entry.get("licenseName"),
                    rows=None,
                    columns=None,
                    features=[],
                    formats=["CSV"],
                    popularity=entry.get("downloadCount") or entry.get("voteCount") or 0,
                    modality=None,
                    last_updated=entry.get("lastUpdated"),
                )
            )

        return datasets
