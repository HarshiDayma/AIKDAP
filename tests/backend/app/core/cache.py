"""Caching layer.

Redis when it is reachable, an in-process TTL map otherwise, behind one
interface. External source responses are cached aggressively — scholarly
metadata barely changes and every provider has a rate limit worth protecting.
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import time
from typing import Any, Optional, Protocol

from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger(__name__)


def cache_key(namespace: str, *parts: Any) -> str:
    """Deterministic key from arbitrary call arguments."""
    raw = json.dumps(parts, sort_keys=True, default=str)
    digest = hashlib.sha256(raw.encode()).hexdigest()[:32]
    return f"{settings.CACHE_NAMESPACE}:{namespace}:{digest}"


class CacheBackend(Protocol):
    async def get(self, key: str) -> Optional[Any]: ...
    async def set(self, key: str, value: Any, ttl: int) -> None: ...
    async def delete(self, key: str) -> None: ...
    async def close(self) -> None: ...


class InMemoryCache:
    """Process-local fallback. Bounded so a long-running worker cannot grow forever."""

    def __init__(self, max_entries: int = 2048) -> None:
        self._store: dict[str, tuple[float, Any]] = {}
        self._max_entries = max_entries
        self._lock = asyncio.Lock()

    async def get(self, key: str) -> Optional[Any]:
        async with self._lock:
            entry = self._store.get(key)
            if not entry:
                return None
            expires_at, value = entry
            if expires_at < time.time():
                self._store.pop(key, None)
                return None
            return value

    async def set(self, key: str, value: Any, ttl: int) -> None:
        async with self._lock:
            if len(self._store) >= self._max_entries:
                # Drop the entries closest to expiry first.
                for stale in sorted(self._store, key=lambda k: self._store[k][0])[:64]:
                    self._store.pop(stale, None)
            self._store[key] = (time.time() + ttl, value)

    async def delete(self, key: str) -> None:
        async with self._lock:
            self._store.pop(key, None)

    async def close(self) -> None:
        self._store.clear()


class RedisCache:
    def __init__(self, client: Any) -> None:
        self._client = client

    async def get(self, key: str) -> Optional[Any]:
        try:
            raw = await self._client.get(key)
            return json.loads(raw) if raw else None
        except Exception as exc:  # cache must never break a request
            logger.warning("cache.get_failed", key=key, error=str(exc))
            return None

    async def set(self, key: str, value: Any, ttl: int) -> None:
        try:
            await self._client.set(key, json.dumps(value, default=str), ex=ttl)
        except Exception as exc:
            logger.warning("cache.set_failed", key=key, error=str(exc))

    async def delete(self, key: str) -> None:
        try:
            await self._client.delete(key)
        except Exception as exc:
            logger.warning("cache.delete_failed", key=key, error=str(exc))

    async def close(self) -> None:
        try:
            await self._client.aclose()
        except Exception:
            pass


class CacheService:
    """Facade with lazy backend selection and a `get_or_set` helper."""

    def __init__(self) -> None:
        self._backend: Optional[CacheBackend] = None
        self._init_lock = asyncio.Lock()

    async def _get_backend(self) -> CacheBackend:
        if self._backend is not None:
            return self._backend

        async with self._init_lock:
            if self._backend is not None:
                return self._backend

            if not settings.CACHE_ENABLED:
                self._backend = InMemoryCache()
                return self._backend

            try:
                import redis.asyncio as aioredis

                client = aioredis.from_url(
                    settings.REDIS_CACHE_URL,
                    decode_responses=True,
                    socket_connect_timeout=2,
                    socket_timeout=2,
                )
                await client.ping()
                self._backend = RedisCache(client)
                logger.info("cache.backend", backend="redis")
            except Exception as exc:
                logger.info("cache.backend", backend="memory", reason=str(exc)[:120])
                self._backend = InMemoryCache()

            return self._backend

    async def get(self, key: str) -> Optional[Any]:
        backend = await self._get_backend()
        return await backend.get(key)

    async def set(self, key: str, value: Any, ttl: Optional[int] = None) -> None:
        backend = await self._get_backend()
        await backend.set(key, value, ttl or settings.CACHE_TTL_SECONDS)

    async def delete(self, key: str) -> None:
        backend = await self._get_backend()
        await backend.delete(key)

    async def get_or_set(self, key: str, factory: Any, ttl: Optional[int] = None) -> Any:
        """Return the cached value or await `factory()` and cache the result."""
        cached = await self.get(key)
        if cached is not None:
            return cached
        value = await factory()
        if value is not None:
            await self.set(key, value, ttl)
        return value

    async def close(self) -> None:
        if self._backend is not None:
            await self._backend.close()
            self._backend = None


cache_service = CacheService()
