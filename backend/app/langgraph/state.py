"""The LangGraph run state.

Parallel branches (paper / internet / dataset / technology agents) all run
from the same superstep, so any key more than one node can write needs a
reducer — otherwise LangGraph raises `InvalidUpdateError` on the merge.
`agent_progress` and `errors` are written by every agent; everything else is
owned by exactly one node and needs no reducer.
"""

from __future__ import annotations

import operator
from typing import Annotated, Any, Optional, TypedDict


def _merge_dicts(left: dict, right: dict) -> dict:
    merged = dict(left or {})
    merged.update(right or {})
    return merged


class ResearchInput(TypedDict):
    """Normalized request — the direct translation of the frontend's
    `CreateResearchInput` into what the graph actually needs."""

    run_id: str
    title: str
    objective: str
    domain: str
    depth: str  # "quick" | "standard" | "deep_dive"
    tags: list[str]
    year_from: Optional[int]
    year_to: Optional[int]
    paper_limit: int
    min_citations: int
    include_preprints: bool
    include_datasets: bool
    include_code_only: bool
    sources: list[str]
    llm_provider: str
    llm_model: str
    llm_temperature: float
    llm_max_tokens: int


class ResearchRunState(TypedDict, total=False):
    input: ResearchInput

    # Per-agent live status, keyed by the frontend's AgentKey
    # (orchestrator / paper_search / internet_research / dataset / tech_stack / synthesis).
    agent_progress: Annotated[dict[str, dict[str, Any]], _merge_dicts]

    # Any non-fatal problem an agent hit — surfaced in the final payload,
    # never silently dropped.
    errors: Annotated[list[dict[str, Any]], operator.add]

    # Orchestrator planning output
    subqueries: list[str]

    # One result slot per agent — each written by exactly one node.
    papers: list[dict[str, Any]]
    web_research: dict[str, Any]
    datasets: list[dict[str, Any]]
    tech_stack: dict[str, Any]
    analysis: dict[str, Any]
    synopsis: dict[str, Any]
    roadmap: dict[str, Any]
