"""GitHub REST API — free, keyless (60 req/hour; `GITHUB_TOKEN` raises this to
5,000 req/hour). Used both for the Internet Research Agent's repository
signals and the Technology Recommendation Agent's ecosystem grounding.
"""

from __future__ import annotations

import dataclasses
from typing import Any

from app.core.cache import cache_key
from app.core.config import Settings
from app.core.exceptions import AikdapError
from app.core.logging import get_logger
from app.integrations.base import SourceIntegration
from app.integrations.schemas import RawRepo, RawWebResult

logger = get_logger(__name__)


class GithubClient(SourceIntegration[RawWebResult]):
    source_name = "github"
    result_type = RawWebResult

    def __init__(self, settings: Settings, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        self._base_url = settings.GITHUB_API_URL
        self._token = settings.GITHUB_TOKEN

    def _headers(self) -> dict[str, str]:
        headers = {"Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28"}
        if self._token:
            headers["Authorization"] = f"Bearer {self._token}"
        return headers

    async def _fetch(self, query: str, limit: int, **kwargs: Any) -> list[RawWebResult]:
        data = await self._http.get_json(
            f"{self._base_url}/search/repositories",
            source=self.source_name,
            params={"q": query, "sort": "stars", "order": "desc", "per_page": min(limit, 30)},
            headers=self._headers(),
        )

        results: list[RawWebResult] = []
        for item in data.get("items", []) or []:
            stars = item.get("stargazers_count") or 0
            results.append(
                RawWebResult(
                    title=f"{item.get('full_name')} ({stars:,} stars)",
                    url=item.get("html_url", ""),
                    source_type="github",
                    snippet=item.get("description") or "No description provided.",
                    published_at=item.get("pushed_at"),
                    score=stars,
                    source=self.source_name,
                )
            )
        return results

    async def repositories(self, query: str, limit: int = 10) -> list[RawRepo]:
        """Structured repo signals for the Technology Recommendation Agent."""
        key = cache_key(f"source:{self.source_name}:repos", query.strip().lower(), limit)
        cached = await self._cache.get(key)
        if cached is not None:
            return [RawRepo(**item) for item in cached]

        try:
            data = await self._http.get_json(
                f"{self._base_url}/search/repositories",
                source=self.source_name,
                params={"q": query, "sort": "stars", "order": "desc", "per_page": min(limit, 30)},
                headers=self._headers(),
            )
        except AikdapError as exc:
            logger.warning("source.failed", source=self.source_name, query=query[:80], error=exc.message)
            return []

        repos: list[RawRepo] = []
        for item in data.get("items", []) or []:
            license_obj = item.get("license") or {}
            repos.append(
                RawRepo(
                    name=item.get("full_name", ""),
                    description=item.get("description") or "",
                    url=item.get("html_url", ""),
                    stars=item.get("stargazers_count") or 0,
                    language=item.get("language"),
                    topics=item.get("topics") or [],
                    license=license_obj.get("spdx_id"),
                    forks=item.get("forks_count") or 0,
                    updated_at=item.get("pushed_at"),
                )
            )

        await self._cache.set(key, [dataclasses.asdict(r) for r in repos], self.cache_ttl_seconds)
        return repos
