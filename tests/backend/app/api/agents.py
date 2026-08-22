"""Read-only agent pipeline capability endpoint.

Not a second research API — `agent_pipeline()` reads the exact same
`AGENT_META`/`AGENT_DEPENDENCIES` maps that drive the live SSE stream in
`app/api/research.py`, so what this returns can never drift from what the
orchestrator actually executes.
"""

from __future__ import annotations

from fastapi import APIRouter

from app.schemas.agents import AgentCapability, AgentPipeline
from app.services.agent_meta import AGENT_ORDER, agent_pipeline

router = APIRouter(prefix="/agents", tags=["Agents"])


@router.get("", response_model=AgentPipeline)
async def get_agent_pipeline():
    return AgentPipeline(
        agents=[AgentCapability.model_validate(a) for a in agent_pipeline()],
        execution_order=AGENT_ORDER,
    )
