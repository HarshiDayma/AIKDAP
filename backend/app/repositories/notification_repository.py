from __future__ import annotations

from typing import Any

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.research import NotificationORM


class NotificationRepository:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def list_for_owner(self, owner_id: str, limit: int = 50) -> list[NotificationORM]:
        result = await self.db.execute(
            select(NotificationORM)
            .where(NotificationORM.owner_id == owner_id)
            .order_by(NotificationORM.created_at.desc())
            .limit(limit)
        )
        return list(result.scalars().all())

    async def create(self, **fields: Any) -> NotificationORM:
        row = NotificationORM(**fields)
        self.db.add(row)
        await self.db.flush()
        await self.db.refresh(row)
        return row

    async def mark_all_read(self, owner_id: str) -> None:
        await self.db.execute(
            update(NotificationORM).where(NotificationORM.owner_id == owner_id).values(read=True)
        )
        await self.db.flush()
