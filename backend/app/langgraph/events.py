"""Live progress events.

Every agent reports through an `AgentReporter` bound to one of the six agent
keys the frontend already knows about (`AgentKey` in `frontend/src/types`).
Analyzer, synopsis and planner — three distinct backend agents — all report
under the single `synthesis` key, because that is the one node the shipped
agent-graph UI renders for that stage; the frontend contract is fixed, so the
mapping happens here instead.

Events are pushed through LangGraph's custom stream channel
(`get_stream_writer`), so they interleave live with the graph's own execution
— no side-channel queue duplicating what LangGraph already gives us.
"""

from __future__ import annotations

import time
import uuid
from dataclasses import dataclass, field
from typing import Literal

from langgraph.config import get_stream_writer

AgentKey = Literal["orchestrator", "paper_search", "internet_research", "dataset", "tech_stack", "synthesis"]
AgentState = Literal["idle", "queued", "running", "completed", "failed"]
LogLevel = Literal["info", "success", "warn", "error"]


@dataclass
class AgentEvent:
    """One update for a single agent — the writer merges it into that agent's
    running snapshot; the API layer reshapes the snapshot into the frontend's
    `AgentStatus` on the way out."""

    agent: AgentKey
    state: AgentState
    message: str
    progress: int | None = None
    items_found: int | None = None
    tokens_used: int | None = None
    log_level: LogLevel = "info"
    log_message: str | None = None
    timestamp: float = field(default_factory=time.time)
    event_id: str = field(default_factory=lambda: uuid.uuid4().hex)

    def to_dict(self) -> dict:
        return {
            "type": "agent",
            "agent": self.agent,
            "state": self.state,
            "message": self.message,
            "progress": self.progress,
            "items_found": self.items_found,
            "tokens_used": self.tokens_used,
            "log_level": self.log_level,
            "log_message": self.log_message or self.message,
            "timestamp": self.timestamp,
            "event_id": self.event_id,
        }


class AgentReporter:
    """Bound to one agent key; agents call this instead of touching the
    stream writer or the state dict directly."""

    def __init__(self, agent: AgentKey) -> None:
        self.agent = agent
        self._tokens_used = 0
        self._items_found = 0

    def _emit(self, **kwargs) -> None:
        try:
            writer = get_stream_writer()
        except RuntimeError:
            # No graph context (e.g. a unit test calling the agent directly) — fine to no-op.
            return
        writer(AgentEvent(agent=self.agent, **kwargs).to_dict())

    def queued(self, message: str = "Waiting for orchestrator") -> None:
        self._emit(state="queued", message=message, progress=0)

    def started(self, message: str) -> None:
        self._emit(state="running", message=message, progress=1, log_level="info", log_message=message)

    def progress(
        self,
        message: str,
        *,
        pct: int,
        items_found: int | None = None,
        tokens_used: int | None = None,
        log: str | None = None,
    ) -> None:
        if items_found is not None:
            self._items_found = items_found
        if tokens_used is not None:
            self._tokens_used += tokens_used
        self._emit(
            state="running",
            message=message,
            progress=max(1, min(99, pct)),
            items_found=self._items_found,
            tokens_used=self._tokens_used,
            log_level="info",
            log_message=log,
        )

    def completed(self, message: str, *, items_found: int | None = None) -> None:
        if items_found is not None:
            self._items_found = items_found
        self._emit(
            state="completed",
            message=message,
            progress=100,
            items_found=self._items_found,
            tokens_used=self._tokens_used,
            log_level="success",
            log_message=message,
        )

    def failed(self, message: str) -> None:
        self._emit(
            state="failed",
            message=message,
            items_found=self._items_found,
            tokens_used=self._tokens_used,
            log_level="error",
            log_message=message,
        )

    def add_tokens(self, tokens: int) -> None:
        self._tokens_used += tokens
