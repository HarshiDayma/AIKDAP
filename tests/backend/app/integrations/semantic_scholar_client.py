"""Semantic Scholar Graph API — free, keyless (an API key raises the rate limit
from ~100 req/5min to a much higher tier if `SEMANTIC_SCHOLAR_API_KEY` is set).
"""

from __future__ import annotations

from typing import Any

from app.core.config import Settings
from app.integrations.base import SourceIntegration
from app.integrations.schemas import RawPaper

_FIELDS = (
    "title,abstract,year,authors,citationCount,externalIds,venue,"
    "openAccessPdf,url,publicationTypes,publicationVenue,fieldsOfStudy"
)


class SemanticScholarClient(SourceIntegration[RawPaper]):
    source_name = "semantic_scholar"
    result_type = RawPaper

    def __init__(self, settings: Settings, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        self._base_url = settings.SEMANTIC_SCHOLAR_API_URL
        self._api_key = settings.SEMANTIC_SCHOLAR_API_KEY

    async def _fetch(self, query: str, limit: int, **kwargs: Any) -> list[RawPaper]:
        year_from = kwargs.get("year_from")
        params: dict[str, Any] = {"query": query, "limit": min(limit, 100), "fields": _FIELDS}
        if year_from:
            params["year"] = f"{year_from}-"

        headers = {"x-api-key": self._api_key} if self._api_key else None

        data = await self._http.get_json(
            f"{self._base_url}/paper/search",
            source=self.source_name,
            params=params,
            headers=headers,
        )

        papers: list[RawPaper] = []
        for item in data.get("data", []) or []:
            if not item.get("title"):
                continue
            external_ids = item.get("externalIds") or {}
            venue_obj = item.get("publicationVenue") or {}
            fields_of_study = item.get("fieldsOfStudy") or []

            papers.append(
                RawPaper(
                    title=item["title"],
                    authors=[a.get("name", "") for a in item.get("authors", []) if a.get("name")],
                    year=item.get("year"),
                    abstract=item.get("abstract") or "",
                    doi=external_ids.get("DOI"),
                    citation_count=item.get("citationCount") or 0,
                    url=item.get("url"),
                    pdf_url=(item.get("openAccessPdf") or {}).get("url"),
                    publisher=venue_obj.get("name") or item.get("venue") or None,
                    venue=item.get("venue") or venue_obj.get("name"),
                    research_area=fields_of_study[0] if fields_of_study else None,
                    source=self.source_name,
                    open_access=bool(item.get("openAccessPdf")),
                    external_id=item.get("paperId"),
                )
            )

        return papers
