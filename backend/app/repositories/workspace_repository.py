from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.research import WorkspaceORM


class WorkspaceRepository:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def list_for_owner(self, owner_id: str) -> list[WorkspaceORM]:
        result = await self.db.execute(select(WorkspaceORM).where(WorkspaceORM.owner_id == owner_id))
        return list(result.scalars().all())

    async def create(self, *, id: str, owner_id: str, name: str, plan: str = "Free", members: int = 1) -> WorkspaceORM:
        row = WorkspaceORM(id=id, owner_id=owner_id, name=name, plan=plan, members=members)
        self.db.add(row)
        await self.db.flush()
        await self.db.refresh(row)
        return row

    async def ensure_default(self, owner_id: str, name: str) -> WorkspaceORM:
        existing = await self.list_for_owner(owner_id)
        if existing:
            return existing[0]
        return await self.create(id=f"ws_{owner_id[:8]}_default", owner_id=owner_id, name=name)
