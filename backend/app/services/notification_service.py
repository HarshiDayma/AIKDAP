from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.notification_repository import NotificationRepository
from app.schemas.notification import AppNotification


class NotificationService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self.repo = NotificationRepository(db)

    async def list(self, owner_id: str) -> list[AppNotification]:
        rows = await self.repo.list_for_owner(owner_id)
        return [
            AppNotification(
                id=r.id, title=r.title, body=r.body, level=r.level, read=r.read,
                created_at=r.created_at.isoformat(), session_id=r.session_id,
            )
            for r in rows
        ]

    async def mark_all_read(self, owner_id: str) -> list[AppNotification]:
        await self.repo.mark_all_read(owner_id)
        await self.db.commit()
        return await self.list(owner_id)
