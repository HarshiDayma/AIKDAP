"""RAG follow-up chat, grounded in a run's own retrieved papers.

Retrieval here is deterministic keyword-overlap ranking over the stored
papers (title + abstract + key findings) — real ranking over real retrieved
content, not a vector index. `UserSettings.vectorStore` reports this
truthfully as "not configured" rather than claiming embeddings that aren't
actually wired up; swapping in a real ANN index later is a drop-in
replacement for `_retrieve` below, nothing else in the chat path changes.
"""

from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.utils import keyword_overlap_score, truncate_words
from app.core.config import Settings
from app.core.exceptions import NotFoundError
from app.llm.factory import get_llm_provider
from app.llm.base import LLMProvider
from app.repositories.chat_repository import ChatRepository
from app.repositories.research_repository import ResearchRepository
from app.schemas.chat import ChatMessage, ChatSource
from app.prompts.chat_prompts import CHAT_PROMPT, CHAT_SYSTEM

_TOP_K = 4


class ChatService:
    def __init__(self, db: AsyncSession, settings: Settings) -> None:
        self.db = db
        self.settings = settings
        self.chat_repo = ChatRepository(db)
        self.research_repo = ResearchRepository(db)

    async def list_messages(self, owner_id: str, session_id: str) -> list[ChatMessage]:
        await self._require_session(owner_id, session_id)
        rows = await self.chat_repo.list_for_session(session_id)
        if not rows:
            papers = (await self._require_session(owner_id, session_id)).papers or []
            greeting = (
                f"I've indexed all {len(papers)} papers from this run. Ask me anything about the "
                f"retrieved literature — I answer only from the indexed sources and cite the "
                f"passages I used."
                if papers
                else "This run hasn't retrieved any papers yet, so I don't have anything to answer from."
            )
            return [
                ChatMessage(
                    id=f"msg_{uuid.uuid4().hex[:10]}",
                    role="assistant",
                    content=greeting,
                    created_at=datetime.now(timezone.utc).isoformat(),
                )
            ]
        return [self._to_schema(r) for r in rows]

    async def ask(self, owner_id: str, session_id: str, question: str) -> ChatMessage:
        session = await self._require_session(owner_id, session_id)
        papers = session.papers or []
        history_rows = await self.chat_repo.list_for_session(session_id)

        await self.chat_repo.add(
            id=f"msg_{uuid.uuid4().hex[:10]}",
            session_id=session_id,
            role="user",
            content=question,
        )

        top = self._retrieve(question, papers)
        llm = get_llm_provider(session.model.get("provider") if session.model else None)

        answer_text, sources = await self._answer(llm, session, top, history_rows, question)

        row = await self.chat_repo.add(
            id=f"msg_{uuid.uuid4().hex[:10]}",
            session_id=session_id,
            role="assistant",
            content=answer_text,
            sources=[s.model_dump(by_alias=False) for s in sources],
        )
        await self.db.commit()
        return self._to_schema(row)

    def _retrieve(self, question: str, papers: list[dict]) -> list[dict]:
        scored = sorted(
            papers,
            key=lambda p: keyword_overlap_score(
                question, p.get("title", ""), p.get("abstract", ""), " ".join(p.get("key_findings") or [])
            ),
            reverse=True,
        )
        return scored[:_TOP_K]

    async def _answer(
        self, llm: LLMProvider, session, top: list[dict], history_rows, question: str
    ) -> tuple[str, list[ChatSource]]:
        sources = [
            ChatSource(
                id=f"src_{uuid.uuid4().hex[:8]}",
                title=p.get("title", ""),
                snippet=truncate_words((p.get("key_findings") or [p.get("summary", p.get("abstract", ""))])[0], 40),
                score=(p.get("relevance", 50)) / 100,
                paper_id=p.get("id"),
            )
            for p in top
        ]

        if not top:
            return (
                "This run hasn't retrieved any papers yet, so I have nothing to ground an answer in.",
                [],
            )

        if not llm.is_configured():
            findings = "; ".join(
                f"{p.get('title', 'Untitled')} — {(p.get('key_findings') or [p.get('summary', '')])[0]}"
                for p in top[:3]
            )
            return (
                f"AI synthesis is unavailable (no LLM provider configured). The most relevant "
                f"retrieved papers for this question are: {findings}",
                sources,
            )

        context = [
            {
                "id": p.get("id"),
                "title": p.get("title"),
                "authors": ", ".join((p.get("authors") or [])[:3]),
                "year": p.get("year"),
                "snippet": truncate_words(p.get("abstract", ""), 120),
            }
            for p in top
        ]
        history_text = "\n".join(f"{r.role}: {r.content}" for r in history_rows[-6:]) or "(no prior turns)"

        try:
            result = await llm.generate(
                CHAT_PROMPT.format(
                    context_json=json.dumps(context), history=history_text, question=question
                ),
                system=CHAT_SYSTEM,
                temperature=0.3,
                max_tokens=600,
            )
            return result.text.strip() or "I couldn't generate an answer from the retrieved context.", sources
        except Exception:  # noqa: BLE001 — chat must degrade, never 500
            return (
                "I hit an error reaching the LLM provider. Here is the most relevant retrieved "
                f"paper instead: {top[0].get('title', 'Untitled')}.",
                sources,
            )

    async def _require_session(self, owner_id: str, session_id: str):
        row = await self.research_repo.get(session_id, owner_id)
        if not row:
            raise NotFoundError(f"Research session {session_id} not found")
        return row

    @staticmethod
    def _to_schema(row) -> ChatMessage:
        return ChatMessage(
            id=row.id,
            role=row.role,
            content=row.content,
            created_at=row.created_at.isoformat(),
            sources=[ChatSource.model_validate(s) for s in (row.sources or [])] if row.sources else None,
        )
