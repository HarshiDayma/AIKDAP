"""Shared FastAPI dependency providers for the research API. Thin wrappers
around `app.core.dependencies` that also construct the per-request service
instances — keeps route handlers free of manual wiring."""

from __future__ import annotations

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.core.dependencies import get_db_session, get_owner_id
from app.services.chat_service import ChatService
from app.services.export_service import ExportService
from app.services.notification_service import NotificationService
from app.services.research_service import ResearchService
from app.services.settings_service import SettingsService
from app.services.workspace_service import WorkspaceService

__all__ = ["get_db_session", "get_owner_id", "get_settings"]


def get_research_service(
    db: AsyncSession = Depends(get_db_session), settings: Settings = Depends(get_settings)
) -> ResearchService:
    return ResearchService(db, settings)


def get_chat_service(
    db: AsyncSession = Depends(get_db_session), settings: Settings = Depends(get_settings)
) -> ChatService:
    return ChatService(db, settings)


def get_notification_service(db: AsyncSession = Depends(get_db_session)) -> NotificationService:
    return NotificationService(db)


def get_workspace_service(
    db: AsyncSession = Depends(get_db_session), settings: Settings = Depends(get_settings)
) -> WorkspaceService:
    return WorkspaceService(db, settings)


def get_settings_service(
    db: AsyncSession = Depends(get_db_session), settings: Settings = Depends(get_settings)
) -> SettingsService:
    return SettingsService(db, settings)


def get_export_service(settings: Settings = Depends(get_settings)) -> ExportService:
    return ExportService(settings)
