"""Crossref REST API — free, keyless. `mailto` puts requests in the "polite
pool" for materially better throughput and reliability.
"""

from __future__ import annotations

import re
from typing import Any

from app.core.config import Settings
from app.integrations.base import SourceIntegration
from app.integrations.schemas import RawPaper

_TAG_RE = re.compile(r"<[^>]+>")


class CrossrefClient(SourceIntegration[RawPaper]):
    source_name = "crossref"
    result_type = RawPaper

    def __init__(self, settings: Settings, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        self._base_url = settings.CROSSREF_API_URL
        self._mailto = settings.RESEARCH_CONTACT_EMAIL

    async def _fetch(self, query: str, limit: int, **kwargs: Any) -> list[RawPaper]:
        year_from = kwargs.get("year_from")
        params: dict[str, Any] = {
            "query.bibliographic": query,
            "rows": min(limit, 50),
            "mailto": self._mailto,
            "select": (
                "DOI,title,author,published-print,published-online,container-title,"
                "publisher,is-referenced-by-count,URL,abstract,type,subject"
            ),
        }
        if year_from:
            params["filter"] = f"from-pub-date:{year_from}-01-01"

        data = await self._http.get_json(
            f"{self._base_url}/works",
            source=self.source_name,
            params=params,
            headers={"User-Agent": f"AIKDAP/1.0 (mailto:{self._mailto})"},
        )

        papers: list[RawPaper] = []
        for item in (data.get("message") or {}).get("items", []) or []:
            titles = item.get("title") or []
            if not titles:
                continue

            year = _year_from(item.get("published-print")) or _year_from(item.get("published-online"))
            authors = [
                " ".join(filter(None, [a.get("given"), a.get("family")]))
                for a in item.get("author", []) or []
            ]
            subjects = item.get("subject") or []
            abstract = _TAG_RE.sub(" ", item.get("abstract") or "").strip()

            papers.append(
                RawPaper(
                    title=titles[0],
                    authors=[a for a in authors if a],
                    year=year,
                    abstract=" ".join(abstract.split()),
                    doi=item.get("DOI"),
                    citation_count=item.get("is-referenced-by-count") or 0,
                    url=item.get("URL"),
                    pdf_url=None,
                    publisher=item.get("publisher"),
                    venue=(item.get("container-title") or [None])[0],
                    research_area=subjects[0] if subjects else None,
                    source=self.source_name,
                    open_access=False,
                )
            )

        return papers


def _year_from(date_obj: dict | None) -> int | None:
    if not date_obj:
        return None
    parts = date_obj.get("date-parts") or []
    if parts and parts[0]:
        return parts[0][0]
    return None
