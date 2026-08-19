from __future__ import annotations

from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.research import ChatMessageORM


class ChatRepository:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def list_for_session(self, session_id: str) -> list[ChatMessageORM]:
        result = await self.db.execute(
            select(ChatMessageORM)
            .where(ChatMessageORM.session_id == session_id)
            .order_by(ChatMessageORM.created_at.asc())
        )
        return list(result.scalars().all())

    async def add(self, **fields: Any) -> ChatMessageORM:
        row = ChatMessageORM(**fields)
        self.db.add(row)
        await self.db.flush()
        await self.db.refresh(row)
        return row
