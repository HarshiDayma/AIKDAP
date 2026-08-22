"""OpenAlex — free, keyless. `mailto` opts into the polite pool for higher
throughput. Abstracts are served as an inverted index and reconstructed here.
"""

from __future__ import annotations

from typing import Any

from app.core.config import Settings
from app.integrations.base import SourceIntegration
from app.integrations.schemas import RawPaper


class OpenAlexClient(SourceIntegration[RawPaper]):
    source_name = "openalex"
    result_type = RawPaper

    def __init__(self, settings: Settings, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        self._base_url = settings.OPENALEX_API_URL
        self._mailto = settings.RESEARCH_CONTACT_EMAIL

    async def _fetch(self, query: str, limit: int, **kwargs: Any) -> list[RawPaper]:
        year_from = kwargs.get("year_from")
        params: dict[str, Any] = {
            "search": query,
            "per-page": min(limit, 50),
            "mailto": self._mailto,
            "sort": "relevance_score:desc",
        }
        if year_from:
            params["filter"] = f"from_publication_date:{year_from}-01-01"

        data = await self._http.get_json(
            f"{self._base_url}/works",
            source=self.source_name,
            params=params,
        )

        papers: list[RawPaper] = []
        for item in data.get("results", []) or []:
            title = item.get("title") or item.get("display_name")
            if not title:
                continue

            authors = [
                (a.get("author") or {}).get("display_name", "")
                for a in item.get("authorships", []) or []
            ]
            primary_location = item.get("primary_location") or {}
            source_obj = primary_location.get("source") or {}
            open_access = item.get("open_access") or {}
            best_oa = item.get("best_oa_location") or {}
            topics = item.get("topics") or []
            doi = item.get("doi")
            if doi and doi.startswith("https://doi.org/"):
                doi = doi[len("https://doi.org/") :]

            papers.append(
                RawPaper(
                    title=title,
                    authors=[a for a in authors if a],
                    year=item.get("publication_year"),
                    abstract=_reconstruct_abstract(item.get("abstract_inverted_index")),
                    doi=doi,
                    citation_count=item.get("cited_by_count") or 0,
                    url=primary_location.get("landing_page_url") or item.get("id"),
                    pdf_url=best_oa.get("pdf_url") or primary_location.get("pdf_url"),
                    publisher=source_obj.get("host_organization_name") or source_obj.get("display_name"),
                    venue=source_obj.get("display_name"),
                    research_area=topics[0].get("display_name") if topics else None,
                    source=self.source_name,
                    open_access=bool(open_access.get("is_oa")),
                    external_id=item.get("id"),
                )
            )

        return papers


def _reconstruct_abstract(inverted_index: dict[str, list[int]] | None) -> str:
    """OpenAlex serves abstracts as {word: [positions]} — rebuild the plain text."""
    if not inverted_index:
        return ""
    positioned: list[tuple[int, str]] = []
    for word, positions in inverted_index.items():
        for pos in positions:
            positioned.append((pos, word))
    positioned.sort(key=lambda pair: pair[0])
    return " ".join(word for _, word in positioned)
