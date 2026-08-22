"""Research session service — the seam between the API layer and everything
else: the LangGraph orchestrator, the run event bus, and the repository.

`create_session` returns as soon as the DB row exists; the graph itself runs
in a background `asyncio.Task` that streams progress into `run_event_bus`
(consumed by the SSE endpoint) and persists to the database as agents
complete and again at the very end.
"""

from __future__ import annotations

import asyncio
import time
import uuid
from datetime import datetime, timezone
from typing import Optional

from app.core.config import Settings, get_settings
from app.core.exceptions import NotFoundError, RunCancelledError
from app.core.logging import get_logger
from app.db.database import AsyncSessionLocal
from app.langgraph.orchestrator import ResearchOrchestrator, build_research_input, new_run_id
from app.langgraph.state import ResearchInput
from app.models.research import ResearchSessionORM
from app.repositories.notification_repository import NotificationRepository
from app.repositories.research_repository import ResearchRepository
from app.schemas.common import Paginated
from app.schemas.research import (
    CreateResearchInput,
    ResearchSession,
    ResearchSessionDetail,
)
from app.services.agent_meta import build_agent_statuses, idle_agent_statuses
from app.services.result_mapper import map_datasets, map_papers, map_roadmap, map_synopsis, map_tech_stack
from app.services.run_event_bus import run_event_bus
from app.services.run_registry import run_registry

logger = get_logger(__name__)


class ResearchService:
    def __init__(self, db, settings: Settings | None = None) -> None:
        self.db = db
        self.settings = settings or get_settings()
        self.repo = ResearchRepository(db)

    # ------------------------------------------------------------------ read

    async def list_sessions(
        self,
        owner_id: str,
        *,
        search: Optional[str],
        domain: Optional[str],
        status: Optional[str],
        tag: Optional[str],
        sort: str,
    ) -> Paginated[ResearchSession]:
        rows = await self.repo.list(owner_id, search=search, domain=domain, status=status, tag=tag, sort=sort)
        items = [self._to_session_schema(row) for row in rows]
        return Paginated[ResearchSession](items=items, total=len(items), page=1, page_size=len(items) or 1)

    async def get_detail(self, owner_id: str, session_id: str) -> ResearchSessionDetail:
        row = await self.repo.get(session_id, owner_id)
        if not row:
            raise NotFoundError(f"Research session {session_id} not found")
        return self._to_detail_schema(row)

    # ---------------------------------------------------------------- write

    async def create_session(self, owner_id: str, payload: CreateResearchInput) -> ResearchSession:
        run_id = new_run_id()
        now = datetime.now(timezone.utc)

        row = await self.repo.create(
            id=run_id,
            owner_id=owner_id,
            title=payload.title,
            objective=payload.objective,
            domain=payload.domain,
            status="in_progress",
            depth=payload.depth,
            progress=0,
            tags=payload.tags,
            starred=False,
            model=payload.model.model_dump(by_alias=False),
            filters=payload.filters.model_dump(by_alias=False),
            metrics={
                "papers_analyzed": 0, "datasets_found": 0, "web_sources": 0,
                "tokens_used": 0, "duration_seconds": 0, "confidence": 0,
            },
            agents=idle_agent_statuses(),
            created_at=now,
            updated_at=now,
        )
        await self.db.commit()

        research_input = build_research_input(
            run_id=run_id,
            title=payload.title,
            objective=payload.objective,
            domain=payload.domain,
            depth=payload.depth,
            tags=payload.tags,
            year_from=payload.filters.year_from,
            year_to=payload.filters.year_to,
            paper_limit=payload.filters.paper_limit,
            min_citations=payload.filters.min_citations,
            include_preprints=payload.filters.include_preprints,
            include_datasets=payload.filters.include_datasets,
            include_code_only=payload.filters.include_code_only,
            sources=payload.filters.sources,
            llm_provider=payload.model.provider,
            llm_model=payload.model.model,
            llm_temperature=payload.model.temperature,
            llm_max_tokens=payload.model.max_tokens,
            settings=self.settings,
        )

        cancel_event = asyncio.Event()
        task = asyncio.create_task(_execute_run(owner_id, research_input, self.settings, cancel_event))
        run_registry.register(run_id, task, cancel_event)

        return self._to_session_schema(row)

    async def delete_session(self, owner_id: str, session_id: str) -> None:
        row = await self.repo.get(session_id, owner_id)
        if not row:
            raise NotFoundError(f"Research session {session_id} not found")
        run_registry.cancel(session_id)
        await self.repo.delete(row)
        await self.db.commit()

    async def toggle_star(self, owner_id: str, session_id: str) -> ResearchSession:
        row = await self.repo.get(session_id, owner_id)
        if not row:
            raise NotFoundError(f"Research session {session_id} not found")
        row = await self.repo.update(row, starred=not row.starred)
        await self.db.commit()
        return self._to_session_schema(row)

    async def cancel_run(self, owner_id: str, session_id: str) -> None:
        row = await self.repo.get(session_id, owner_id)
        if not row:
            raise NotFoundError(f"Research session {session_id} not found")
        if not run_registry.cancel(session_id):
            raise RunCancelledError("This run is not currently executing")

    # ---------------------------------------------------------------- maps

    def _to_session_schema(self, row: ResearchSessionORM) -> ResearchSession:
        return ResearchSession(
            id=row.id,
            title=row.title,
            objective=row.objective,
            domain=row.domain,
            status=row.status,
            depth=row.depth,
            progress=row.progress,
            tags=row.tags or [],
            starred=row.starred,
            created_at=row.created_at.isoformat(),
            updated_at=row.updated_at.isoformat(),
            completed_at=row.completed_at.isoformat() if row.completed_at else None,
            owner=self.settings.ANONYMOUS_OWNER_NAME,
            model=row.model,
            filters=row.filters,
            agents=row.agents or [],
            metrics=row.metrics,
        )

    def _to_detail_schema(self, row: ResearchSessionORM) -> ResearchSessionDetail:
        base = self._to_session_schema(row)
        return ResearchSessionDetail(
            **base.model_dump(by_alias=False),
            synopsis=map_synopsis(row.synopsis),
            papers=map_papers(row.papers or []),
            datasets=map_datasets(row.datasets or []),
            tech_stack=map_tech_stack({"recommendations": row.tech_stack or []}),
            roadmap=map_roadmap({"phases": row.roadmap or []}),
        )


async def _execute_run(
    owner_id: str,
    research_input: ResearchInput,
    settings: Settings,
    cancel_event: asyncio.Event,
) -> None:
    """Runs in its own asyncio.Task with its own DB session — the HTTP request
    that created the run has already returned by the time most of this executes."""
    run_id = research_input["run_id"]
    orchestrator = ResearchOrchestrator(settings)
    start = time.monotonic()
    log_bind = logger.bind(run_id=run_id)
    log_bind.info("run.started", title=research_input["title"])

    await run_event_bus.set_status(run_id, "in_progress", 0)

    final_state: dict = {}
    error_message: Optional[str] = None
    last_persisted = 0.0

    try:
        async for kind, payload in orchestrator.stream(research_input, cancel_event=cancel_event):
            if kind == "event":
                await run_event_bus.publish(run_id, payload)
                channel = run_event_bus.snapshot(run_id)
                if channel:
                    overall = _overall_progress(channel.agent_progress)
                    await run_event_bus.set_status(run_id, "in_progress", overall)
                    # Live progress goes out over SSE on every event regardless;
                    # the DB row (polled by the library/dashboard views) only
                    # needs updating a couple of times a second at most.
                    now = time.monotonic()
                    is_terminal = payload.get("state") in ("completed", "failed")
                    if is_terminal or now - last_persisted > 1.0:
                        await _persist_progress(run_id, owner_id, channel, overall)
                        last_persisted = now
            elif kind == "final":
                final_state = payload
    except RunCancelledError:
        error_message = "Run was cancelled by the user"
        log_bind.info("run.cancelled")
    except TimeoutError as exc:
        error_message = str(exc)
        log_bind.error("run.timeout")
    except Exception as exc:  # noqa: BLE001 — the run must reach a terminal state either way
        error_message = f"Unexpected error: {exc}"
        log_bind.error("run.unexpected_error", error=str(exc)[:300])

    duration = round(time.monotonic() - start)
    status = "failed" if error_message else "completed"

    await _finalize_run(run_id, owner_id, final_state, status, error_message, duration)
    await run_event_bus.set_status(run_id, status, 100 if status == "completed" else 0)
    await run_event_bus.mark_done(run_id, error=error_message)
    run_registry.release(run_id)
    log_bind.info("run.finished", status=status, duration_seconds=duration)


def _overall_progress(agent_progress: dict[str, dict]) -> int:
    if not agent_progress:
        return 0
    values = [event.get("progress") or 0 for event in agent_progress.values()]
    return round(sum(values) / max(1, len(values)))


async def _persist_progress(run_id: str, owner_id: str, channel, overall: int) -> None:
    async with AsyncSessionLocal() as session:
        repo = ResearchRepository(session)
        row = await repo.get(run_id, owner_id)
        if not row:
            return
        await repo.update(row, progress=overall, agents=build_agent_statuses(channel))
        await session.commit()


async def _finalize_run(
    run_id: str,
    owner_id: str,
    final_state: dict,
    status: str,
    error_message: Optional[str],
    duration_seconds: int,
) -> None:
    async with AsyncSessionLocal() as session:
        repo = ResearchRepository(session)
        row = await repo.get(run_id, owner_id)
        if not row:
            return

        papers = final_state.get("papers") or []
        datasets = final_state.get("datasets") or []
        tech_stack = final_state.get("tech_stack") or {}
        roadmap = final_state.get("roadmap") or {}
        synopsis = final_state.get("synopsis")
        web_research = final_state.get("web_research") or {}
        errors = final_state.get("errors") or []

        channel = run_event_bus.snapshot(run_id)
        agents_snapshot = build_agent_statuses(channel) if channel else (row.agents or [])
        total_tokens = sum(a.get("tokens_used", 0) for a in agents_snapshot)

        confidence = 0
        if status == "completed":
            signal_count = sum([bool(papers), bool(datasets), bool(tech_stack), bool(synopsis)])
            confidence = min(98, 55 + signal_count * 11 - len(errors) * 8)

        await repo.update(
            row,
            status=status,
            progress=100 if status == "completed" else row.progress,
            agents=agents_snapshot,
            synopsis=synopsis,
            papers=papers,
            datasets=datasets,
            tech_stack=tech_stack.get("recommendations") or [],
            roadmap=roadmap.get("phases") or [],
            web_research=web_research,
            metrics={
                "papers_analyzed": len(papers),
                "datasets_found": len(datasets),
                "web_sources": len((web_research or {}).get("useful_resources") or []),
                "tokens_used": total_tokens,
                "duration_seconds": duration_seconds,
                "confidence": max(0, confidence),
            },
            error_message=error_message,
            completed_at=datetime.now(timezone.utc),
        )

        if status == "completed":
            await NotificationRepository(session).create(
                id=f"ntf_{uuid.uuid4().hex[:12]}",
                owner_id=owner_id,
                title="Synopsis ready",
                body=f"“{row.title}” finished with {len(papers)} papers analysed.",
                level="success",
                session_id=run_id,
            )
        else:
            await NotificationRepository(session).create(
                id=f"ntf_{uuid.uuid4().hex[:12]}",
                owner_id=owner_id,
                title="Research run failed",
                body=f"“{row.title}” did not complete: {error_message or 'unknown error'}",
                level="error",
                session_id=run_id,
            )

        await session.commit()
