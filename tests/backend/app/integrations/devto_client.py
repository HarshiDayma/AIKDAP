"""dev.to public API — free, keyless. A source of recent technical blog posts."""

from __future__ import annotations

from typing import Any

from app.core.config import Settings
from app.integrations.base import SourceIntegration
from app.integrations.schemas import RawWebResult


class DevToClient(SourceIntegration[RawWebResult]):
    source_name = "devto"
    result_type = RawWebResult

    def __init__(self, settings: Settings, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        self._base_url = settings.DEVTO_API_URL

    async def _fetch(self, query: str, limit: int, **kwargs: Any) -> list[RawWebResult]:
        # dev.to has no free-text search endpoint; the tag index is the closest
        # free proxy, so the query is normalised into a tag slug.
        tag = "".join(ch for ch in query.lower() if ch.isalnum())[:24]
        if not tag:
            return []

        data = await self._http.get_json(
            f"{self._base_url}/articles",
            source=self.source_name,
            params={"tag": tag, "per_page": min(limit, 30), "top": 180},
        )
        if not isinstance(data, list):
            return []

        results: list[RawWebResult] = []
        for item in data:
            title = item.get("title")
            url = item.get("url")
            if not title or not url:
                continue

            reactions = item.get("positive_reactions_count") or 0
            results.append(
                RawWebResult(
                    title=title,
                    url=url,
                    source_type="blog",
                    snippet=item.get("description") or "",
                    published_at=item.get("published_at"),
                    score=reactions,
                    source=self.source_name,
                )
            )
        return results
