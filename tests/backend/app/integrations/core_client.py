"""CORE API v3 — free, but requires a registered API key (core.ac.uk/services/api).

Without a key this integration is skipped cleanly; the Paper Search Agent still
has four other real sources.
"""

from __future__ import annotations

from typing import Any

from app.core.config import Settings
from app.integrations.base import SourceIntegration
from app.integrations.schemas import RawPaper


class CoreClient(SourceIntegration[RawPaper]):
    source_name = "core"
    result_type = RawPaper

    def __init__(self, settings: Settings, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        self._base_url = settings.CORE_API_URL
        self._api_key = settings.CORE_API_KEY

    async def _fetch(self, query: str, limit: int, **kwargs: Any) -> list[RawPaper]:
        if not self._api_key:
            return []

        year_from = kwargs.get("year_from")
        search_query = query
        if year_from:
            search_query = f"{query} AND yearPublished>={year_from}"

        data = await self._http.get_json(
            f"{self._base_url}/search/works",
            source=self.source_name,
            params={"q": search_query, "limit": min(limit, 50)},
            headers={"Authorization": f"Bearer {self._api_key}"},
        )

        papers: list[RawPaper] = []
        for item in data.get("results", []) or []:
            if not item.get("title"):
                continue
            authors = [a.get("name", "") for a in item.get("authors", []) or [] if a.get("name")]

            papers.append(
                RawPaper(
                    title=item["title"],
                    authors=authors,
                    year=item.get("yearPublished"),
                    abstract=item.get("abstract") or "",
                    doi=item.get("doi"),
                    citation_count=item.get("citationCount") or 0,
                    url=item.get("links", {}).get("reader") if isinstance(item.get("links"), dict) else None,
                    pdf_url=item.get("downloadUrl"),
                    publisher=item.get("publisher"),
                    venue=(item.get("journals") or [{}])[0].get("title")
                    if item.get("journals")
                    else None,
                    research_area=None,
                    source=self.source_name,
                    open_access=True,
                    external_id=str(item.get("id")) if item.get("id") is not None else None,
                )
            )

        return papers
