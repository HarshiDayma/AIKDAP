"""The Agent Pattern every research agent implements.

A `BaseAgent` is a plain callable: `await agent(state) -> partial_state_update`.
That is exactly the shape a LangGraph node needs, so an agent instance is
registered directly with `graph.add_node(name, agent_instance)` — no adapter
layer. Retry, timeout, progress reporting and failure containment live here
once, so a concrete agent (`execute()`) only writes domain logic.
"""

from __future__ import annotations

import asyncio
from abc import ABC, abstractmethod
from typing import Any

from app.core.config import Settings, get_settings
from app.core.logging import get_logger
from app.langgraph.events import AgentKey, AgentReporter
from app.langgraph.state import ResearchRunState

logger = get_logger(__name__)


class BaseAgent(ABC):
    #: the frontend-visible key this agent reports progress under
    key: AgentKey
    display_name: str

    def __init__(self, settings: Settings | None = None, reporter: AgentReporter | None = None) -> None:
        self.settings = settings or get_settings()
        # Analyzer/Synopsis/Planner share one reporter (all three report under the
        # frontend's single "synthesis" key) so token/item counts accumulate across
        # the pipeline instead of resetting when the next stage starts.
        self.reporter = reporter or AgentReporter(self.key)
        self.max_retries = self.settings.AGENT_MAX_RETRIES
        self.timeout_seconds = self.settings.AGENT_TIMEOUT_SECONDS

    @abstractmethod
    async def execute(self, state: ResearchRunState) -> dict[str, Any]:
        """Do the agent's work. Raise on failure — `__call__` handles retry/containment."""
        raise NotImplementedError

    async def __call__(self, state: ResearchRunState) -> dict[str, Any]:
        attempts = self.max_retries + 1
        last_error: Exception | None = None

        for attempt in range(1, attempts + 1):
            try:
                return await asyncio.wait_for(self.execute(state), timeout=self.timeout_seconds)
            except asyncio.TimeoutError as exc:
                last_error = exc
                logger.warning(
                    "agent.timeout",
                    agent=self.key,
                    attempt=attempt,
                    timeout=self.timeout_seconds,
                )
            except Exception as exc:  # noqa: BLE001 — an agent must never crash the run
                last_error = exc
                logger.warning(
                    "agent.error",
                    agent=self.key,
                    attempt=attempt,
                    error=str(exc)[:300],
                )

            if attempt <= self.max_retries:
                self.reporter.progress(
                    f"{self.display_name} hit an error — retrying ({attempt}/{self.max_retries})",
                    pct=5,
                )
                await asyncio.sleep(min(2**attempt, 8))

        message = f"{self.display_name} failed after {attempts} attempt(s): {last_error}"
        logger.error("agent.failed", agent=self.key, error=str(last_error)[:300])
        self.reporter.failed(message)
        return {"errors": [{"agent": self.key, "message": str(last_error)[:500]}]}
