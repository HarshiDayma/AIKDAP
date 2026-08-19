"""Shared async HTTP client for every outbound integration.

One pooled `httpx.AsyncClient` for the whole process, wrapped with:

* per-source pacing (see `SourceRateLimiter`),
* bounded exponential backoff with jitter on 429/5xx/network errors,
* `Retry-After` awareness,
* per-request timeouts,
* structured logging of every attempt.

Integrations never touch httpx directly, so retry and pacing policy lives in one
place.
"""

from __future__ import annotations

import asyncio
import random
from typing import Any, Optional

import httpx

from app.core.config import settings
from app.core.exceptions import ExternalServiceError, RateLimitError
from app.core.logging import get_logger
from app.core.rate_limit import source_rate_limiter

logger = get_logger(__name__)

RETRYABLE_STATUS = {408, 425, 429, 500, 502, 503, 504}


class HttpClient:
    """Thin, policy-carrying wrapper around a shared httpx client."""

    def __init__(self) -> None:
        self._client: Optional[httpx.AsyncClient] = None
        self._lock = asyncio.Lock()

    async def client(self) -> httpx.AsyncClient:
        if self._client is not None and not self._client.is_closed:
            return self._client

        async with self._lock:
            if self._client is not None and not self._client.is_closed:
                return self._client
            self._client = httpx.AsyncClient(
                timeout=httpx.Timeout(
                    settings.HTTP_TIMEOUT_SECONDS,
                    connect=settings.HTTP_CONNECT_TIMEOUT_SECONDS,
                ),
                limits=httpx.Limits(
                    max_connections=settings.HTTP_MAX_CONNECTIONS,
                    max_keepalive_connections=settings.HTTP_MAX_CONNECTIONS // 2,
                ),
                headers={
                    "User-Agent": settings.HTTP_USER_AGENT,
                    "Accept-Encoding": "gzip, deflate",
                },
                follow_redirects=True,
            )
            return self._client

    async def request(
        self,
        method: str,
        url: str,
        *,
        source: str,
        params: Optional[dict[str, Any]] = None,
        headers: Optional[dict[str, str]] = None,
        json_body: Optional[dict[str, Any]] = None,
        timeout: Optional[float] = None,
        max_retries: Optional[int] = None,
    ) -> httpx.Response:
        """Perform a request with pacing + retries. Raises `ExternalServiceError`."""
        client = await self.client()
        attempts = (max_retries if max_retries is not None else settings.HTTP_MAX_RETRIES) + 1
        last_error: Optional[str] = None

        for attempt in range(1, attempts + 1):
            await source_rate_limiter.acquire(source)
            try:
                response = await client.request(
                    method,
                    url,
                    params=params,
                    headers=headers,
                    json=json_body,
                    timeout=timeout or settings.HTTP_TIMEOUT_SECONDS,
                )
            except (httpx.TimeoutException, httpx.TransportError) as exc:
                last_error = f"{type(exc).__name__}: {exc}"
                logger.warning(
                    "http.transport_error",
                    source=source,
                    url=url,
                    attempt=attempt,
                    error=last_error[:200],
                )
                if attempt == attempts:
                    raise ExternalServiceError(source, f"{source} unreachable: {last_error}") from exc
                await self._sleep_backoff(attempt)
                continue

            if response.status_code in RETRYABLE_STATUS:
                retry_after = self._retry_after(response)
                last_error = f"HTTP {response.status_code}"
                logger.warning(
                    "http.retryable_status",
                    source=source,
                    url=url,
                    status=response.status_code,
                    attempt=attempt,
                )
                if response.status_code == 429:
                    source_rate_limiter.backoff(source, retry_after or 5.0)
                if attempt == attempts:
                    if response.status_code == 429:
                        raise RateLimitError(
                            f"{source} rate limit exceeded",
                            details={"source": source},
                        )
                    raise ExternalServiceError(
                        source,
                        f"{source} returned {response.status_code}",
                        details={"status": response.status_code},
                    )
                await self._sleep_backoff(attempt, retry_after)
                continue

            if response.status_code >= 400:
                # 4xx other than 429 will not fix themselves — fail fast.
                raise ExternalServiceError(
                    source,
                    f"{source} returned {response.status_code}: {response.text[:180]}",
                    details={"status": response.status_code},
                    retryable=False,
                )

            logger.debug("http.ok", source=source, url=url, status=response.status_code)
            return response

        raise ExternalServiceError(source, last_error or "request failed")

    async def get_json(self, url: str, *, source: str, **kwargs: Any) -> Any:
        response = await self.request("GET", url, source=source, **kwargs)
        try:
            return response.json()
        except ValueError as exc:
            raise ExternalServiceError(source, f"{source} returned malformed JSON") from exc

    async def get_text(self, url: str, *, source: str, **kwargs: Any) -> str:
        response = await self.request("GET", url, source=source, **kwargs)
        return response.text

    async def post_json(self, url: str, *, source: str, **kwargs: Any) -> Any:
        response = await self.request("POST", url, source=source, **kwargs)
        try:
            return response.json()
        except ValueError as exc:
            raise ExternalServiceError(source, f"{source} returned malformed JSON") from exc

    @staticmethod
    def _retry_after(response: httpx.Response) -> Optional[float]:
        header = response.headers.get("retry-after")
        if not header:
            return None
        try:
            return min(float(header), 30.0)
        except ValueError:
            return None

    @staticmethod
    async def _sleep_backoff(attempt: int, retry_after: Optional[float] = None) -> None:
        if retry_after:
            await asyncio.sleep(retry_after)
            return
        # Exponential with full jitter, capped so a run cannot stall.
        delay = min(2 ** (attempt - 1), 8) * (0.5 + random.random() / 2)
        await asyncio.sleep(delay)

    async def close(self) -> None:
        if self._client is not None and not self._client.is_closed:
            await self._client.aclose()
        self._client = None


http_client = HttpClient()
