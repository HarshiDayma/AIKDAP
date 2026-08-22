from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_db_session, get_owner_id, get_settings
from app.core.config import Settings
from app.schemas.dashboard import DashboardOverview
from app.services.dashboard_service import build_dashboard

router = APIRouter(tags=["Dashboard"])


@router.get("/dashboard", response_model=DashboardOverview)
async def get_dashboard(
    owner_id: str = Depends(get_owner_id),
    db: AsyncSession = Depends(get_db_session),
    settings: Settings = Depends(get_settings),
):
    return await build_dashboard(db, owner_id, settings)
