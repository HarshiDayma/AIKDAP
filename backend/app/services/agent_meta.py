"""Static agent metadata + the mapping from live `RunChannel` state to the
frontend's `AgentStatus[]` shape.

Mirrors `AGENT_META` / the dependency graph in
`frontend/src/lib/constants.ts` and `frontend/src/services/mock/data.ts`
exactly — this is the seam between the backend's internal agent keys and what
the shipped agent-graph UI expects to render.
"""

from __future__ import annotations

import uuid
from typing import Any

from app.langgraph.events import AgentKey
from app.services.run_event_bus import RunChannel

AGENT_ORDER: list[AgentKey] = [
    "orchestrator", "paper_search", "internet_research", "dataset", "tech_stack", "synthesis",
]

AGENT_META: dict[AgentKey, dict[str, str]] = {
    "orchestrator": {"name": "Orchestrator", "role": "Plans the run and routes work across agents"},
    "paper_search": {"name": "Paper Search Agent", "role": "arXiv, Semantic Scholar & OpenAlex retrieval"},
    "internet_research": {"name": "Internet Research Agent", "role": "Blogs, docs and industry sources"},
    "dataset": {"name": "Dataset Agent", "role": "Benchmark and corpus discovery"},
    "tech_stack": {"name": "Tech Stack Agent", "role": "Frameworks, models and infrastructure fit"},
    "synthesis": {"name": "Synthesis Agent", "role": "Gap analysis, synopsis and roadmap"},
}

# Longer, UI-facing descriptions + presentation metadata for the read-only
# `GET /api/agents` capability endpoint. Kept separate from AGENT_META above
# so the hot path (building live AgentStatus snapshots on every SSE tick)
# never touches this heavier, rarely-read data.
AGENT_DESCRIPTIONS: dict[AgentKey, dict[str, object]] = {
    "orchestrator": {
        "description": (
            "Expands the research objective into a handful of focused search "
            "queries and dispatches the four parallel research agents with a "
            "token budget sized to the requested depth."
        ),
        "icon": "compass",
        "stage": "planning",
        "backend_modules": ["orchestrator_agent"],
    },
    "paper_search": {
        "description": (
            "Searches arXiv, Semantic Scholar, Crossref, CORE and OpenAlex in "
            "parallel, de-duplicates and scores the results, then summarises "
            "the top-ranked papers with an LLM-written synopsis, advantages "
            "and limitations."
        ),
        "icon": "file-search",
        "stage": "parallel_research",
        "backend_modules": ["paper_agent"],
    },
    "internet_research": {
        "description": (
            "Searches GitHub repositories, Hacker News, Stack Overflow and "
            "dev.to for real-world adoption signals, trends and community "
            "discussion, then synthesises the findings into a grounded "
            "narrative."
        ),
        "icon": "globe",
        "stage": "parallel_research",
        "backend_modules": ["internet_agent"],
    },
    "dataset": {
        "description": (
            "Searches HuggingFace Datasets, Kaggle, Papers with Code and the "
            "UCI ML Repository for benchmark datasets, ranking each by "
            "topical overlap with the objective and provider popularity."
        ),
        "icon": "database",
        "stage": "parallel_research",
        "backend_modules": ["dataset_agent"],
    },
    "tech_stack": {
        "description": (
            "Grounds its recommendations in live GitHub ecosystem signals "
            "(stars, activity, license) for the domain, then asks the LLM to "
            "rank a technology stack across 13 categories from language to "
            "vector database."
        ),
        "icon": "cpu",
        "stage": "parallel_research",
        "backend_modules": ["technology_agent"],
    },
    "synthesis": {
        "description": (
            "Three sequential stages sharing one progress track: the "
            "Research Analyzer compares papers and identifies gaps, the "
            "Synopsis Generator writes the cited executive report, and the "
            "Planner Generator produces the phased implementation roadmap."
        ),
        "icon": "brain",
        "stage": "synthesis",
        "backend_modules": ["research_analyzer", "synopsis_generator", "planner_generator"],
    },
}

AGENT_DEPENDENCIES: dict[AgentKey, list[AgentKey]] = {
    "orchestrator": [],
    "paper_search": ["orchestrator"],
    "internet_research": ["orchestrator"],
    "dataset": ["orchestrator"],
    "tech_stack": ["orchestrator"],
    "synthesis": ["paper_search", "internet_research", "dataset", "tech_stack"],
}


def agent_pipeline() -> list[dict[str, Any]]:
    """The static capability list backing `GET /api/agents` — every field
    traces back to `AGENT_META`/`AGENT_DEPENDENCIES` above, the same maps the
    live run stream uses, so this can never describe an agent that doesn't
    actually exist in the orchestration graph."""
    return [
        {
            "key": key,
            "name": AGENT_META[key]["name"],
            "role": AGENT_META[key]["role"],
            "description": AGENT_DESCRIPTIONS[key]["description"],
            "icon": AGENT_DESCRIPTIONS[key]["icon"],
            "stage": AGENT_DESCRIPTIONS[key]["stage"],
            "depends_on": AGENT_DEPENDENCIES[key],
            "backend_modules": AGENT_DESCRIPTIONS[key]["backend_modules"],
        }
        for key in AGENT_ORDER
    ]


def idle_agent_statuses() -> list[dict[str, Any]]:
    """The `agents` snapshot for a session that hasn't started executing yet."""
    return [
        {
            "key": key,
            "name": AGENT_META[key]["name"],
            "role": AGENT_META[key]["role"],
            "state": "idle",
            "progress": 0,
            "message": "Waiting for orchestrator" if key != "orchestrator" else "Waiting to start",
            "items_found": 0,
            "tokens_used": 0,
            "started_at": None,
            "completed_at": None,
            "depends_on": AGENT_DEPENDENCIES[key],
            "logs": [],
        }
        for key in AGENT_ORDER
    ]


def build_agent_statuses(channel: RunChannel) -> list[dict[str, Any]]:
    """Full `AgentStatus[]` built from the channel's latest per-agent event."""
    statuses = []
    for key in AGENT_ORDER:
        event = channel.agent_progress.get(key)
        logs = [to_log_entry(e) for e in channel.agent_logs.get(key, [])]
        logs = [log for log in logs if log is not None]
        if event is None:
            statuses.append(
                {
                    "key": key,
                    "name": AGENT_META[key]["name"],
                    "role": AGENT_META[key]["role"],
                    "state": "idle",
                    "progress": 0,
                    "message": "Waiting for orchestrator" if key != "orchestrator" else "Queued",
                    "items_found": 0,
                    "tokens_used": 0,
                    "started_at": None,
                    "completed_at": None,
                    "depends_on": AGENT_DEPENDENCIES[key],
                    "logs": logs,
                }
            )
            continue

        state = event.get("state", "idle")
        statuses.append(
            {
                "key": key,
                "name": AGENT_META[key]["name"],
                "role": AGENT_META[key]["role"],
                "state": state,
                "progress": event.get("progress") or (100 if state == "completed" else 0),
                "message": event.get("message", ""),
                "items_found": event.get("items_found") or 0,
                "tokens_used": event.get("tokens_used") or 0,
                "started_at": _iso(channel.agent_started_at.get(key)),
                "completed_at": _iso(channel.agent_completed_at.get(key)),
                "depends_on": AGENT_DEPENDENCIES[key],
                "logs": logs,
            }
        )
    return statuses


def to_log_entry(event: dict[str, Any]) -> dict[str, Any] | None:
    if not event.get("log_message"):
        return None
    return {
        "id": f"log_{uuid.uuid4().hex[:10]}",
        "timestamp": _iso(event.get("timestamp")),
        "level": event.get("log_level", "info"),
        "message": event.get("log_message"),
    }


def _iso(epoch: float | None) -> str | None:
    if epoch is None:
        return None
    from datetime import datetime, timezone

    return datetime.fromtimestamp(epoch, tz=timezone.utc).isoformat()
