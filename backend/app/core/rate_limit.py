"""Rate limiting.

Two independent concerns:

* `SourceRateLimiter` paces *outbound* calls so AIKDAP stays inside each free
  provider's published policy (arXiv asks for one request every three seconds,
  Semantic Scholar allows ~1 rps unauthenticated, and so on).
* `RateLimitMiddleware` protects *inbound* API traffic with a token bucket per
  client.
"""

from __future__ import annotations

import asyncio
import time
from collections import defaultdict
from typing import Callable

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger(__name__)


class SourceRateLimiter:
    """Async token bucket keyed by source name (one bucket per upstream API)."""

    def __init__(self, rates: dict[str, float] | None = None) -> None:
        self._rates = rates or settings.SOURCE_RATE_LIMITS
        self._next_slot: dict[str, float] = defaultdict(float)
        self._locks: dict[str, asyncio.Lock] = defaultdict(asyncio.Lock)

    async def acquire(self, source: str) -> None:
        rate = self._rates.get(source)
        if not rate or rate <= 0:
            return

        interval = 1.0 / rate
        async with self._locks[source]:
            now = time.monotonic()
            wait_for = self._next_slot[source] - now
            if wait_for > 0:
                await asyncio.sleep(wait_for)
                now = time.monotonic()
            self._next_slot[source] = max(now, self._next_slot[source]) + interval

    def backoff(self, source: str, seconds: float) -> None:
        """Push the next slot out after a 429 from the provider."""
        self._next_slot[source] = max(self._next_slot[source], time.monotonic() + seconds)
        logger.warning("source.backoff", source=source, seconds=round(seconds, 2))


source_rate_limiter = SourceRateLimiter()


class _Bucket:
    __slots__ = ("tokens", "updated_at")

    def __init__(self, tokens: float) -> None:
        self.tokens = tokens
        self.updated_at = time.monotonic()


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Per-client token bucket over the inbound API."""

    # Streaming and health endpoints are exempt: SSE holds one long connection
    # and health checks must never be throttled.
    EXEMPT_PREFIXES = ("/health", "/docs", "/redoc", "/openapi.json")
    EXEMPT_SUFFIXES = ("/stream",)

    def __init__(self, app: Callable) -> None:
        super().__init__(app)
        self._buckets: dict[str, _Bucket] = {}
        self._capacity = float(settings.RATE_LIMIT_BURST)
        self._refill_per_second = settings.RATE_LIMIT_PER_MINUTE / 60.0

    def _client_key(self, request: Request) -> str:
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            return forwarded.split(",")[0].strip()
        return request.client.host if request.client else "unknown"

    async def dispatch(self, request: Request, call_next):
        path = request.url.path
        if (
            not settings.RATE_LIMIT_ENABLED
            or path.startswith(self.EXEMPT_PREFIXES)
            or path.endswith(self.EXEMPT_SUFFIXES)
        ):
            return await call_next(request)

        key = self._client_key(request)
        bucket = self._buckets.get(key)
        now = time.monotonic()

        if bucket is None:
            bucket = _Bucket(self._capacity)
            self._buckets[key] = bucket
        else:
            elapsed = now - bucket.updated_at
            bucket.tokens = min(self._capacity, bucket.tokens + elapsed * self._refill_per_second)
            bucket.updated_at = now

        if bucket.tokens < 1:
            retry_after = max(1, int((1 - bucket.tokens) / self._refill_per_second))
            logger.warning("api.rate_limited", client=key, path=path)
            return JSONResponse(
                status_code=429,
                content={
                    "detail": "Too many requests. Slow down and try again shortly.",
                    "code": "rate_limited",
                },
                headers={"Retry-After": str(retry_after)},
            )

        bucket.tokens -= 1
        bucket.updated_at = now

        # Opportunistic cleanup so the map cannot grow without bound.
        if len(self._buckets) > 4096:
            cutoff = now - 300
            for stale in [k for k, b in self._buckets.items() if b.updated_at < cutoff]:
                self._buckets.pop(stale, None)

        return await call_next(request)
