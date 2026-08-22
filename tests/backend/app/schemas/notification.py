from __future__ import annotations

from typing import Optional

from app.schemas.base import CamelModel
from app.schemas.enums import LogLevel


class AppNotification(CamelModel):
    id: str
    title: str
    body: str
    level: LogLevel
    read: bool
    created_at: str
    session_id: Optional[str] = None
