from __future__ import annotations

from app.schemas.base import CamelModel


class Workspace(CamelModel):
    id: str
    name: str
    plan: str
    members: int
