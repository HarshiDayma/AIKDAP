"""Repository for research sessions — the only place that writes SQLAlchemy
queries for this table. Services depend on this, never on the ORM model
directly, so the storage layer can change without touching business logic.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Optional

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.research import ResearchSessionORM


class ResearchRepository:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def create(self, **fields: Any) -> ResearchSessionORM:
        row = ResearchSessionORM(**fields)
        self.db.add(row)
        await self.db.flush()
        await self.db.refresh(row)
        return row

    async def get(self, session_id: str, owner_id: str) -> Optional[ResearchSessionORM]:
        result = await self.db.execute(
            select(ResearchSessionORM).where(
                ResearchSessionORM.id == session_id,
                ResearchSessionORM.owner_id == owner_id,
            )
        )
        return result.scalar_one_or_none()

    async def list(
        self,
        owner_id: str,
        *,
        search: Optional[str] = None,
        domain: Optional[str] = None,
        status: Optional[str] = None,
        tag: Optional[str] = None,
        sort: str = "recent",
    ) -> list[ResearchSessionORM]:
        query = select(ResearchSessionORM).where(ResearchSessionORM.owner_id == owner_id)

        if domain and domain != "all":
            query = query.where(ResearchSessionORM.domain == domain)
        if status and status != "all":
            query = query.where(ResearchSessionORM.status == status)
        if search:
            like = f"%{search.lower()}%"
            query = query.where(
                func.lower(ResearchSessionORM.title).like(like)
                | func.lower(ResearchSessionORM.objective).like(like)
            )

        if sort == "oldest":
            query = query.order_by(ResearchSessionORM.updated_at.asc())
        elif sort == "title":
            query = query.order_by(ResearchSessionORM.title.asc())
        elif sort == "papers":
            # papers is JSONB; sort in Python after fetch since portable JSON
            # array-length ordering isn't worth a DB-specific expression here.
            query = query.order_by(ResearchSessionORM.updated_at.desc())
        else:
            query = query.order_by(ResearchSessionORM.updated_at.desc())

        result = await self.db.execute(query)
        rows = list(result.scalars().all())

        if tag:
            rows = [r for r in rows if tag in (r.tags or [])]
        if sort == "papers":
            rows.sort(key=lambda r: len((r.papers or [])), reverse=True)

        return rows

    async def update(self, row: ResearchSessionORM, **fields: Any) -> ResearchSessionORM:
        for key, value in fields.items():
            setattr(row, key, value)
        row.updated_at = datetime.now(timezone.utc)
        await self.db.flush()
        await self.db.refresh(row)
        return row

    async def delete(self, row: ResearchSessionORM) -> None:
        await self.db.delete(row)
        await self.db.flush()

    async def count(self, owner_id: str) -> int:
        result = await self.db.execute(
            select(func.count()).select_from(ResearchSessionORM).where(ResearchSessionORM.owner_id == owner_id)
        )
        return result.scalar() or 0
