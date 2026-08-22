"""Dependency-injection providers.

FastAPI routes and services ask for these instead of importing singletons
directly, which keeps everything mockable in tests.
"""

from __future__ import annotations

from typing import AsyncIterator

from fastapi import Depends, Header
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cache import CacheService, cache_service
from app.core.config import Settings, get_settings
from app.core.http import HttpClient, http_client
from app.db.database import AsyncSessionLocal
from app.llm.base import LLMProvider
from app.llm.factory import get_llm_provider


async def get_db_session() -> AsyncIterator[AsyncSession]:
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


def get_cache() -> CacheService:
    return cache_service


def get_http() -> HttpClient:
    return http_client


def get_llm(settings: Settings = Depends(get_settings)) -> LLMProvider:
    return get_llm_provider(settings.LLM_PROVIDER)


async def get_owner_id(
    x_user_id: str | None = Header(default=None, alias="X-User-Id"),
    settings: Settings = Depends(get_settings),
) -> str:
    """
    Resolves the caller's workspace owner.

    The shipped frontend has no auth guard on the research pages, so by default
    (`REQUIRE_AUTH=false`) every unauthenticated request is attributed to a
    single provisioned anonymous owner. Multi-tenant deployments can flip
    `REQUIRE_AUTH` and require the `X-User-Id` header (set by a real auth layer)
    without touching route signatures.
    """
    if x_user_id:
        return x_user_id
    return settings.ANONYMOUS_OWNER_EMAIL
