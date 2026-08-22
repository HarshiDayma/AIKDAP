"""Best-effort code-repository lookup via Papers with Code, keyed by arXiv id.

Only run for the top-scored papers (bounded) — it is one extra HTTP call per
paper and free-tier PapersWithCode has no generous rate ceiling.
"""

from __future__ import annotations

import asyncio
import re

from app.core.cache import CacheService, cache_key
from app.core.config import Settings
from app.core.exceptions import AikdapError
from app.core.http import HttpClient
from app.core.logging import get_logger

logger = get_logger(__name__)
_ARXIV_ID_RE = re.compile(r"(\d{4}\.\d{4,5})")


async def find_code_url(
    *, arxiv_or_paper_url: str | None, http: HttpClient, cache: CacheService, settings: Settings
) -> str | None:
    if not arxiv_or_paper_url:
        return None
    match = _ARXIV_ID_RE.search(arxiv_or_paper_url)
    if not match:
        return None
    arxiv_id = match.group(1)

    key = cache_key("source:paperswithcode:repo", arxiv_id)
    cached = await cache.get(key)
    if cached is not None:
        return cached or None

    try:
        data = await http.get_json(
            f"{settings.PAPERSWITHCODE_API_URL}/papers/",
            source="paperswithcode",
            params={"arxiv_id": arxiv_id},
        )
    except AikdapError:
        return None

    results = data.get("results") if isinstance(data, dict) else None
    if not results:
        await cache.set(key, "", ttl=settings.CACHE_TTL_SECONDS)
        return None

    paper_id = results[0].get("id")
    if not paper_id:
        return None

    try:
        repos = await http.get_json(
            f"{settings.PAPERSWITHCODE_API_URL}/papers/{paper_id}/repositories/",
            source="paperswithcode",
        )
    except AikdapError:
        return None

    repo_results = repos.get("results") if isinstance(repos, dict) else None
    url = repo_results[0].get("url") if repo_results else None
    await cache.set(key, url or "", ttl=settings.CACHE_TTL_SECONDS)
    return url


async def enrich_code_urls(
    urls: list[str | None],
    *,
    http: HttpClient,
    cache: CacheService,
    settings: Settings,
    concurrency: int = 4,
) -> list[str | None]:
    semaphore = asyncio.Semaphore(concurrency)

    async def bound(url: str | None) -> str | None:
        async with semaphore:
            return await find_code_url(arxiv_or_paper_url=url, http=http, cache=cache, settings=settings)

    return await asyncio.gather(*[bound(u) for u in urls])
