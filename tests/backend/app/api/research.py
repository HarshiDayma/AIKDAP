"""The research session API — the surface `frontend/src/services/research.ts`
actually calls. Every route, path and response shape here is a direct mirror
of that file; nothing is renamed or restructured on the backend's terms.
"""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import StreamingResponse
from starlette import status

from app.api.deps import get_chat_service, get_export_service, get_owner_id, get_research_service
from app.schemas.chat import AskRequest, ChatMessage
from app.schemas.common import Paginated
from app.schemas.research import (
    AgentLogEntry,
    AgentStatus,
    AgentStreamEvent,
    CreateResearchInput,
    ExportJob,
    ExportRequest,
    ResearchSession,
    ResearchSessionDetail,
)
from app.services.agent_meta import build_agent_statuses
from app.services.chat_service import ChatService
from app.services.export_service import ExportService
from app.services.research_service import ResearchService
from app.services.run_event_bus import run_event_bus

router = APIRouter(prefix="/research-sessions", tags=["Research"])


@router.get("", response_model=Paginated[ResearchSession])
async def list_sessions(
    search: Optional[str] = Query(default=None),
    domain: Optional[str] = Query(default=None),
    status_: Optional[str] = Query(default=None, alias="status"),
    tag: Optional[str] = Query(default=None),
    sort: str = Query(default="recent"),
    owner_id: str = Depends(get_owner_id),
    service: ResearchService = Depends(get_research_service),
):
    return await service.list_sessions(owner_id, search=search, domain=domain, status=status_, tag=tag, sort=sort)


@router.post("", response_model=ResearchSession, status_code=status.HTTP_201_CREATED)
async def create_session(
    payload: CreateResearchInput,
    owner_id: str = Depends(get_owner_id),
    service: ResearchService = Depends(get_research_service),
):
    return await service.create_session(owner_id, payload)


@router.get("/{session_id}", response_model=ResearchSessionDetail)
async def get_session(
    session_id: str,
    owner_id: str = Depends(get_owner_id),
    service: ResearchService = Depends(get_research_service),
):
    return await service.get_detail(owner_id, session_id)


@router.delete("/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_session(
    session_id: str,
    owner_id: str = Depends(get_owner_id),
    service: ResearchService = Depends(get_research_service),
):
    await service.delete_session(owner_id, session_id)


@router.post("/{session_id}/star", response_model=ResearchSession)
async def toggle_star(
    session_id: str,
    owner_id: str = Depends(get_owner_id),
    service: ResearchService = Depends(get_research_service),
):
    return await service.toggle_star(owner_id, session_id)


@router.post("/{session_id}/cancel", status_code=status.HTTP_204_NO_CONTENT)
async def cancel_run(
    session_id: str,
    owner_id: str = Depends(get_owner_id),
    service: ResearchService = Depends(get_research_service),
):
    await service.cancel_run(owner_id, session_id)


@router.post("/{session_id}/export", response_model=ExportJob)
async def export_session(
    session_id: str,
    payload: ExportRequest,
    owner_id: str = Depends(get_owner_id),
    research_service: ResearchService = Depends(get_research_service),
    export_service: ExportService = Depends(get_export_service),
):
    detail = await research_service.get_detail(owner_id, session_id)
    job_id, url = export_service.write_and_get_url(detail, payload.format)
    return ExportJob(
        id=job_id,
        session_id=session_id,
        format=payload.format,
        status="ready",
        url=url,
        created_at=datetime.now(timezone.utc).isoformat(),
    )


@router.get("/{session_id}/chat", response_model=list[ChatMessage])
async def get_chat(
    session_id: str,
    owner_id: str = Depends(get_owner_id),
    service: ChatService = Depends(get_chat_service),
):
    return await service.list_messages(owner_id, session_id)


@router.post("/{session_id}/chat", response_model=ChatMessage)
async def ask_chat(
    session_id: str,
    payload: AskRequest,
    owner_id: str = Depends(get_owner_id),
    service: ChatService = Depends(get_chat_service),
):
    return await service.ask(owner_id, session_id, payload.question)


@router.get("/{session_id}/stream")
async def stream_agents(
    session_id: str,
    request: Request,
    owner_id: str = Depends(get_owner_id),
    service: ResearchService = Depends(get_research_service),
):
    """Server-sent events — one full `AgentStreamEvent` snapshot per agent
    update, matching `frontend/src/services/research.ts`'s `EventSource`
    consumer exactly (`onmessage` expects the complete `agents[]` array on
    every tick, not a delta)."""
    channel = run_event_bus.snapshot(session_id)

    if channel is None or channel.done:
        # Not currently executing in this process — replay the persisted
        # terminal state as a single event so a late/refreshed subscriber
        # still gets a well-formed stream instead of an empty one.
        detail = await service.get_detail(owner_id, session_id)

        async def replay():
            event = AgentStreamEvent(
                session_id=session_id,
                timestamp=datetime.now(timezone.utc).isoformat(),
                agents=[AgentStatus.model_validate(a) for a in detail.agents],
                overall_progress=detail.progress,
                status=detail.status,
                log=None,
            )
            yield _sse(event)

        return StreamingResponse(replay(), media_type="text/event-stream", headers=_SSE_HEADERS)

    async def live():
        _channel, queue = await run_event_bus.subscribe(session_id)
        try:
            yield _sse(_build_event(session_id, _channel, None))
            while True:
                if await request.is_disconnected():
                    break
                try:
                    raw_event = await asyncio.wait_for(queue.get(), timeout=15.0)
                except asyncio.TimeoutError:
                    yield ": keep-alive\n\n"
                    continue
                if raw_event is None:
                    yield _sse(_build_event(session_id, _channel, None))
                    break
                log_entry = _to_log_entry(raw_event)
                yield _sse(_build_event(session_id, _channel, log_entry))
        finally:
            await run_event_bus.unsubscribe(session_id, queue)

    return StreamingResponse(live(), media_type="text/event-stream", headers=_SSE_HEADERS)


_SSE_HEADERS = {"Cache-Control": "no-cache", "X-Accel-Buffering": "no", "Connection": "keep-alive"}


def _build_event(session_id: str, channel, log_entry: Optional[dict]) -> AgentStreamEvent:
    return AgentStreamEvent(
        session_id=session_id,
        timestamp=datetime.now(timezone.utc).isoformat(),
        agents=[AgentStatus.model_validate(a) for a in build_agent_statuses(channel)],
        overall_progress=channel.overall_progress,
        status=channel.status,
        log=AgentLogEntry.model_validate(log_entry) if log_entry else None,
    )


def _to_log_entry(event: dict) -> Optional[dict]:
    from app.services.agent_meta import to_log_entry

    return to_log_entry(event)


def _sse(event: AgentStreamEvent) -> str:
    return f"data: {event.model_dump_json(by_alias=True)}\n\n"
