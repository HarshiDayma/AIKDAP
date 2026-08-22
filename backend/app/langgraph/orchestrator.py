"""High-level entry point for running a research request through the graph.

Wraps `CompiledStateGraph.astream(..., stream_mode=["custom", "values"])`:
"custom" chunks are the live `AgentEvent`s each agent emits; the last "values"
chunk is the fully-merged final state, handed back for persistence. A
run-level timeout and a cooperative cancellation event sit around the whole
iteration — an agent hanging (or a user hitting "cancel") does not leak the
graph execution forever.
"""

from __future__ import annotations

import asyncio
from typing import Any, AsyncIterator, Optional
from uuid import uuid4

from app.agents.registry import build_agent_set
from app.core.config import Settings, get_settings
from app.core.exceptions import RunCancelledError
from app.core.logging import get_logger
from app.langgraph.graph import build_research_graph
from app.langgraph.state import ResearchInput, ResearchRunState

logger = get_logger(__name__)


def build_research_input(
    *,
    run_id: str,
    title: str,
    objective: str,
    domain: str,
    depth: str,
    tags: list[str],
    year_from: Optional[int],
    year_to: Optional[int],
    paper_limit: Optional[int],
    min_citations: int,
    include_preprints: bool,
    include_datasets: bool,
    include_code_only: bool,
    sources: list[str],
    llm_provider: str,
    llm_model: str,
    llm_temperature: float,
    llm_max_tokens: int,
    settings: Settings | None = None,
) -> ResearchInput:
    settings = settings or get_settings()
    return ResearchInput(
        run_id=run_id,
        title=title.strip(),
        objective=objective.strip(),
        domain=domain,
        depth=depth,
        tags=tags,
        year_from=year_from,
        year_to=year_to,
        paper_limit=settings.paper_limit_for(depth, paper_limit),
        min_citations=max(0, min_citations),
        include_preprints=include_preprints,
        include_datasets=include_datasets,
        include_code_only=include_code_only,
        sources=sources,
        llm_provider=llm_provider,
        llm_model=llm_model,
        llm_temperature=llm_temperature,
        llm_max_tokens=llm_max_tokens,
    )


class ResearchOrchestrator:
    """One instance per app process; builds a fresh agent set (and therefore a
    fresh graph) per run so concurrent runs never share agent-level state."""

    def __init__(self, settings: Settings | None = None) -> None:
        self.settings = settings or get_settings()

    async def stream(
        self,
        research_input: ResearchInput,
        *,
        cancel_event: Optional[asyncio.Event] = None,
    ) -> AsyncIterator[tuple[str, Any]]:
        """Yields ("event", AgentEvent-dict) for every live progress update and
        exactly one ("final", ResearchRunState-dict) at the end."""
        agents = build_agent_set(self.settings)
        graph = build_research_graph(agents)

        initial_state: ResearchRunState = {"input": research_input, "agent_progress": {}, "errors": []}

        final_state: dict[str, Any] = dict(initial_state)
        stream = graph.astream(initial_state, stream_mode=["custom", "values"])

        try:
            async with asyncio.timeout(self.settings.RUN_TIMEOUT_SECONDS):
                async for mode, chunk in stream:
                    if cancel_event is not None and cancel_event.is_set():
                        logger.info("run.cancelled", run_id=research_input["run_id"])
                        raise RunCancelledError("Run was cancelled")

                    if mode == "custom":
                        yield "event", chunk
                    elif mode == "values":
                        final_state = chunk
        except asyncio.TimeoutError as exc:
            logger.error("run.timeout", run_id=research_input["run_id"])
            raise TimeoutError(
                f"Research run exceeded {self.settings.RUN_TIMEOUT_SECONDS}s and was aborted"
            ) from exc
        finally:
            await stream.aclose()

        yield "final", final_state


def new_run_id() -> str:
    return f"rs_{uuid4().hex[:16]}"
