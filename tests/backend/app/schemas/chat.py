from __future__ import annotations

from typing import Optional

from app.schemas.base import CamelModel
from app.schemas.enums import ChatRole


class ChatSource(CamelModel):
    id: str
    title: str
    snippet: str
    score: float
    paper_id: Optional[str] = None


class ChatMessage(CamelModel):
    id: str
    role: ChatRole
    content: str
    created_at: str
    pending: Optional[bool] = None
    sources: Optional[list[ChatSource]] = None


class AskRequest(CamelModel):
    question: str
