from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.repositories.workspace_repository import WorkspaceRepository
from app.schemas.workspace import Workspace


class WorkspaceService:
    def __init__(self, db: AsyncSession, settings: Settings) -> None:
        self.db = db
        self.settings = settings
        self.repo = WorkspaceRepository(db)

    async def list(self, owner_id: str) -> list[Workspace]:
        rows = await self.repo.list_for_owner(owner_id)
        if not rows:
            row = await self.repo.ensure_default(owner_id, f"{self.settings.ANONYMOUS_OWNER_NAME}'s Workspace")
            await self.db.commit()
            rows = [row]
        return [Workspace(id=r.id, name=r.name, plan=r.plan, members=r.members) for r in rows]
