"""StackExchange API (Stack Overflow site) — free, keyless, with a shared
low daily quota per IP that the source rate limiter respects.
"""

from __future__ import annotations

from typing import Any

from app.core.config import Settings
from app.integrations.base import SourceIntegration
from app.integrations.schemas import RawWebResult


class StackExchangeClient(SourceIntegration[RawWebResult]):
    source_name = "stackexchange"
    result_type = RawWebResult

    def __init__(self, settings: Settings, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        self._base_url = settings.STACKEXCHANGE_API_URL

    async def _fetch(self, query: str, limit: int, **kwargs: Any) -> list[RawWebResult]:
        data = await self._http.get_json(
            f"{self._base_url}/search/advanced",
            source=self.source_name,
            params={
                "order": "desc",
                "sort": "relevance",
                "q": query,
                "site": "stackoverflow",
                "pagesize": min(limit, 30),
                "filter": "default",
            },
        )

        results: list[RawWebResult] = []
        for item in data.get("items", []) or []:
            title = item.get("title")
            link = item.get("link")
            if not title or not link:
                continue

            score = item.get("score") or 0
            answers = item.get("answer_count") or 0
            results.append(
                RawWebResult(
                    title=title,
                    url=link,
                    source_type="community",
                    snippet=f"{score} score, {answers} answers, {'answered' if item.get('is_answered') else 'open'}.",
                    published_at=None,
                    score=score,
                    source=self.source_name,
                )
            )
        return results
