"""Hacker News, via the free Algolia search API — no key required. A solid
proxy for "what is the developer community saying right now".
"""

from __future__ import annotations

from typing import Any

from app.core.config import Settings
from app.integrations.base import SourceIntegration
from app.integrations.schemas import RawWebResult


class HackerNewsClient(SourceIntegration[RawWebResult]):
    source_name = "hackernews"
    result_type = RawWebResult

    def __init__(self, settings: Settings, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        self._base_url = settings.HACKERNEWS_API_URL

    async def _fetch(self, query: str, limit: int, **kwargs: Any) -> list[RawWebResult]:
        data = await self._http.get_json(
            f"{self._base_url}/search",
            source=self.source_name,
            params={
                "query": query,
                "tags": "story",
                "hitsPerPage": min(limit, 30),
                "numericFilters": "points>5",
            },
        )

        results: list[RawWebResult] = []
        for hit in data.get("hits", []) or []:
            title = hit.get("title") or hit.get("story_title")
            url = hit.get("url") or hit.get("story_url")
            if not title or not url:
                continue

            points = hit.get("points") or 0
            comments = hit.get("num_comments") or 0
            results.append(
                RawWebResult(
                    title=title,
                    url=url,
                    source_type="community",
                    snippet=f"{points} points, {comments} comments on Hacker News.",
                    published_at=hit.get("created_at"),
                    score=points,
                    source=self.source_name,
                )
            )
        return results
