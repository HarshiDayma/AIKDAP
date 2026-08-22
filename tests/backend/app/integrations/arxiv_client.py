"""arXiv — free, keyless, Atom XML feed. No official rate limit header, but the
project asks for no more than one request every three seconds, which
`SOURCE_RATE_LIMITS["arxiv"]` (0.34 rps) honours.
"""

from __future__ import annotations

from typing import Any
from xml.etree import ElementTree

from app.core.config import Settings
from app.core.exceptions import ExternalServiceError
from app.integrations.base import SourceIntegration
from app.integrations.schemas import RawPaper

_ATOM = "{http://www.w3.org/2005/Atom}"
_ARXIV = "{http://arxiv.org/schemas/atom}"


class ArxivClient(SourceIntegration[RawPaper]):
    source_name = "arxiv"
    result_type = RawPaper

    def __init__(self, settings: Settings, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        self._base_url = settings.ARXIV_API_URL

    async def _fetch(self, query: str, limit: int, **kwargs: Any) -> list[RawPaper]:
        year_from = kwargs.get("year_from")
        search_query = f"all:{query}"

        raw = await self._http.get_text(
            self._base_url,
            source=self.source_name,
            params={
                "search_query": search_query,
                "start": 0,
                "max_results": min(limit, 50),
                "sortBy": "relevance",
                "sortOrder": "descending",
            },
        )

        try:
            root = ElementTree.fromstring(raw)
        except ElementTree.ParseError as exc:
            raise ExternalServiceError(self.source_name, "malformed Atom feed") from exc

        papers: list[RawPaper] = []
        for entry in root.findall(f"{_ATOM}entry"):
            title = _text(entry, f"{_ATOM}title")
            summary = _text(entry, f"{_ATOM}summary")
            published = _text(entry, f"{_ATOM}published")
            year = int(published[:4]) if published[:4].isdigit() else None
            if year_from and year and year < year_from:
                continue

            authors = [
                _text(author, f"{_ATOM}name")
                for author in entry.findall(f"{_ATOM}author")
                if _text(author, f"{_ATOM}name")
            ]

            abs_url = None
            pdf_url = None
            for link in entry.findall(f"{_ATOM}link"):
                href = link.get("href")
                if link.get("type") == "application/pdf" or link.get("title") == "pdf":
                    pdf_url = href
                elif link.get("rel") == "alternate":
                    abs_url = href

            doi_el = entry.find(f"{_ARXIV}doi")
            journal_el = entry.find(f"{_ARXIV}journal_ref")
            primary_category = entry.find(f"{_ARXIV}primary_category")

            papers.append(
                RawPaper(
                    title=" ".join(title.split()),
                    authors=authors,
                    year=year,
                    abstract=" ".join(summary.split()),
                    doi=doi_el.text.strip() if doi_el is not None and doi_el.text else None,
                    citation_count=0,  # arXiv does not track citations
                    url=abs_url,
                    pdf_url=pdf_url,
                    publisher="arXiv",
                    venue=journal_el.text.strip() if journal_el is not None and journal_el.text else "arXiv preprint",
                    research_area=(
                        primary_category.get("term") if primary_category is not None else None
                    ),
                    source=self.source_name,
                    open_access=True,
                )
            )

        return papers


def _text(el: ElementTree.Element, tag: str) -> str:
    found = el.find(tag)
    return (found.text or "").strip() if found is not None and found.text else ""
