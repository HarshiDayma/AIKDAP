"""Read-only agent pipeline metadata.

This is not a second research API — it exposes the same `AGENT_META` /
`AGENT_DEPENDENCIES` maps that already drive the live SSE stream
(`app/services/agent_meta.py`), so the frontend's agent list can never drift
from what the orchestrator actually runs.
"""

from __future__ import annotations

from app.schemas.base import CamelModel
from app.schemas.enums import AgentKey

PipelineStage = str  # "planning" | "parallel_research" | "synthesis"


class AgentCapability(CamelModel):
    key: AgentKey
    name: str
    role: str
    description: str
    icon: str
    stage: PipelineStage
    depends_on: list[AgentKey]
    backend_modules: list[str]


class AgentPipeline(CamelModel):
    agents: list[AgentCapability]
    execution_order: list[AgentKey]
