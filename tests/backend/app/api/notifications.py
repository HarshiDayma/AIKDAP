from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import get_notification_service, get_owner_id
from app.schemas.notification import AppNotification
from app.services.notification_service import NotificationService

router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.get("", response_model=list[AppNotification])
async def list_notifications(
    owner_id: str = Depends(get_owner_id),
    service: NotificationService = Depends(get_notification_service),
):
    return await service.list(owner_id)


@router.post("/read", response_model=list[AppNotification])
async def mark_notifications_read(
    owner_id: str = Depends(get_owner_id),
    service: NotificationService = Depends(get_notification_service),
):
    return await service.mark_all_read(owner_id)
