"""Shared plumbing for source integrations: caching + defensive failure.

Every integration extends `SourceIntegration` and implements `_fetch`. The base
class wraps it with response caching (via `CacheService`) and turns any
exception into a logged empty result — one flaky free API must never take down
a whole research run.
"""

from __future__ import annotations

import dataclasses
from abc import ABC, abstractmethod
from typing import Any, Generic, TypeVar

from app.core.cache import CacheService, cache_key
from app.core.exceptions import AikdapError
from app.core.http import HttpClient
from app.core.logging import get_logger

T = TypeVar("T")

logger = get_logger(__name__)


class SourceIntegration(ABC, Generic[T]):
    """Base for a single external data source."""

    #: short, stable identifier used for rate limiting, caching and logging
    source_name: str
    #: how long a query's results stay cached
    cache_ttl_seconds: int = 60 * 60 * 6
    #: the dataclass `_fetch` returns a list of — required so cached results
    #: survive a JSON round-trip through the Redis backend intact instead of
    #: being silently flattened to their `str()` repr by `json.dumps(default=str)`
    result_type: type

    def __init__(self, http: HttpClient, cache: CacheService) -> None:
        self._http = http
        self._cache = cache

    @abstractmethod
    async def _fetch(self, query: str, limit: int, **kwargs: Any) -> list[T]:
        """Provider-specific fetch + normalize. Raise on failure; the base class handles it."""
        raise NotImplementedError

    async def search(self, query: str, limit: int = 10, **kwargs: Any) -> list[T]:
        if not query or not query.strip():
            return []

        key = cache_key(f"source:{self.source_name}", query.strip().lower(), limit, kwargs)
        cached = await self._cache.get(key)
        if cached is not None:
            return self._deserialize(cached)

        try:
            results = await self._fetch(query, limit, **kwargs)
        except AikdapError as exc:
            logger.warning(
                "source.failed",
                source=self.source_name,
                query=query[:80],
                error=exc.message,
            )
            return []
        except Exception as exc:  # noqa: BLE001 — a source must never crash the run
            logger.warning(
                "source.unexpected_error",
                source=self.source_name,
                query=query[:80],
                error=str(exc)[:200],
            )
            return []

        await self._cache.set(key, self._serialize(results), self.cache_ttl_seconds)
        return results

    def _serialize(self, results: list[T]) -> list[dict]:
        return [dataclasses.asdict(item) for item in results]

    def _deserialize(self, cached: list[dict]) -> list[T]:
        try:
            return [self.result_type(**item) for item in cached]
        except (TypeError, ValueError) as exc:
            # A stale cache entry from a since-changed dataclass shape — treat
            # as a miss rather than propagating a confusing error upward.
            logger.warning("source.cache_shape_mismatch", source=self.source_name, error=str(exc)[:150])
            return []
