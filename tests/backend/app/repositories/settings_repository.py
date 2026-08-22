from __future__ import annotations

from typing import Any, Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.research import UserSettingsORM


class SettingsRepository:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def get(self, owner_id: str) -> Optional[UserSettingsORM]:
        result = await self.db.execute(select(UserSettingsORM).where(UserSettingsORM.owner_id == owner_id))
        return result.scalar_one_or_none()

    async def upsert(self, owner_id: str, **fields: Any) -> UserSettingsORM:
        row = await self.get(owner_id)
        if row is None:
            row = UserSettingsORM(owner_id=owner_id, **fields)
            self.db.add(row)
        else:
            for key, value in fields.items():
                setattr(row, key, value)
        await self.db.flush()
        await self.db.refresh(row)
        return row
