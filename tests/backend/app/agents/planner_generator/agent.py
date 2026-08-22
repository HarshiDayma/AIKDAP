"""Planner Generator.

Produces the phased execution roadmap — milestones, tasks, risks,
dependencies, testing strategy and deployment plan — grounded in the
recommended tech stack and datasets. Last stage of the shared "synthesis"
pipeline; finalizes the run.
"""

from __future__ import annotations

import json
import uuid
from typing import Any

from app.agents.base import BaseAgent
from app.agents.llm_support import generate_structured
from app.langgraph.state import ResearchRunState
from app.llm.factory import get_llm_provider
from app.prompts.planner_prompts import PLANNER_PROMPT, PLANNER_SYSTEM

_FALLBACK_PHASES = [
    {
        "title": "Setup & Data Pipeline",
        "summary": "Stand up the environment and the ingestion path for the recommended datasets.",
        "duration_weeks": 2,
        "risk": "low",
        "tasks": [
            {"title": "Provision repository, CI and environment config", "owner": "Platform", "estimate_hours": 8},
            {"title": "Wire the recommended datasets into the pipeline", "owner": "Backend", "estimate_hours": 12},
        ],
        "deliverables": ["Reproducible dev environment", "Ingested fixture dataset"],
        "stack": [],
    },
    {
        "title": "Core Development",
        "summary": "Build the core functionality using the recommended technology stack.",
        "duration_weeks": 3,
        "risk": "medium",
        "tasks": [
            {"title": "Implement the core service layer", "owner": "Backend", "estimate_hours": 16},
            {"title": "Build the primary user-facing flow", "owner": "Frontend", "estimate_hours": 14},
        ],
        "deliverables": ["Working end-to-end prototype"],
        "stack": [],
    },
    {
        "title": "Evaluation & Testing",
        "summary": "Validate correctness and quality against the literature-derived criteria.",
        "duration_weeks": 2,
        "risk": "medium",
        "tasks": [
            {"title": "Write unit and integration tests", "owner": "Backend", "estimate_hours": 10},
            {"title": "Run evaluation against benchmark datasets", "owner": "Research", "estimate_hours": 10},
        ],
        "deliverables": ["Test suite", "Evaluation report"],
        "stack": [],
    },
    {
        "title": "Deployment & Hardening",
        "summary": "Ship to production with monitoring and a rollback path.",
        "duration_weeks": 1,
        "risk": "low",
        "tasks": [
            {"title": "Set up deployment pipeline", "owner": "Platform", "estimate_hours": 8},
            {"title": "Wire monitoring and alerting", "owner": "Platform", "estimate_hours": 6},
        ],
        "deliverables": ["Production deployment", "Monitoring dashboards"],
        "stack": [],
    },
]


class PlannerGeneratorAgent(BaseAgent):
    key = "synthesis"
    display_name = "Planner Generator"

    async def execute(self, state: ResearchRunState) -> dict[str, Any]:
        inp = state["input"]
        tech_stack = state.get("tech_stack") or {}
        datasets = state.get("datasets") or []

        self.reporter.progress("Sequencing phases from the recommended stack", pct=15)

        tech_categories = tech_stack.get("categories") or {}
        tech_summary = {
            cat: [opt.get("name") for opt in (opts or []) if isinstance(opt, dict)]
            for cat, opts in tech_categories.items()
        }
        dataset_payload = [{"name": d["name"], "task_type": d.get("task_type")} for d in datasets[:8]]

        llm = get_llm_provider(inp.get("llm_provider"))
        all_stack_names = [name for names in tech_summary.values() for name in names]

        def fallback() -> dict[str, Any]:
            phases = [dict(p, stack=all_stack_names[:3]) for p in _FALLBACK_PHASES]
            return {
                "phases": phases,
                "risks": [
                    {
                        "risk": "Scope grows beyond the initial plan",
                        "likelihood": "medium",
                        "mitigation": "Timebox each phase and re-scope at the phase boundary.",
                    }
                ],
                "dependencies": all_stack_names[:5],
                "testing_strategy": ["Unit tests per module", "Integration tests on the primary flow"],
                "deployment_plan": ["Containerize the service", "Deploy behind a managed load balancer"],
            }

        self.reporter.progress("Estimating effort and identifying risks", pct=55)

        parsed, tokens = await generate_structured(
            llm,
            prompt=PLANNER_PROMPT.format(
                title=inp["title"],
                objective=inp["objective"],
                domain=inp["domain"],
                depth=inp["depth"],
                tech_summary_json=json.dumps(tech_summary),
                datasets_json=json.dumps(dataset_payload),
            ),
            system=PLANNER_SYSTEM,
            reporter=self.reporter,
            fallback=fallback,
            temperature=0.35,
            max_tokens=3500,
        )
        self.reporter.add_tokens(tokens)

        phases_raw = parsed.get("phases") or []
        phases = []
        cumulative_dep: list[str] = []
        week_cursor = 1
        for i, phase in enumerate(phases_raw):
            phase_id = f"phase_{i + 1}"
            tasks = [
                {
                    "id": f"{phase_id}_t{j}",
                    "title": t.get("title", ""),
                    "done": False,
                    "owner": t.get("owner", "Engineering"),
                    "estimate_hours": int(t.get("estimate_hours", 8) or 8),
                }
                for j, t in enumerate(phase.get("tasks") or [])
            ]
            duration_weeks = _safe_weeks(phase.get("duration_weeks"))
            week_start = week_cursor
            week_end = week_start + duration_weeks - 1
            week_cursor = week_end + 1

            phases.append(
                {
                    "id": phase_id,
                    "order": i + 1,
                    "title": phase.get("title", f"Phase {i + 1}"),
                    "summary": phase.get("summary", ""),
                    "duration_label": f"Week {week_start}" if week_start == week_end else f"Week {week_start}–{week_end}",
                    "risk": phase.get("risk") if phase.get("risk") in ("low", "medium", "high") else "medium",
                    "tasks": tasks,
                    "deliverables": phase.get("deliverables") or [],
                    "stack": phase.get("stack") or [],
                    "depends_on": list(cumulative_dep),
                }
            )
            cumulative_dep = [phase_id]

        roadmap = {
            "id": f"roadmap_{uuid.uuid4().hex[:12]}",
            "phases": phases,
            "risks": parsed.get("risks") or [],
            "dependencies": parsed.get("dependencies") or [],
            "testing_strategy": parsed.get("testing_strategy") or [],
            "deployment_plan": parsed.get("deployment_plan") or [],
        }

        self.reporter.completed(
            "Synopsis, gap analysis and roadmap generated", items_found=1
        )
        return {"roadmap": roadmap}


def _safe_weeks(weeks: Any) -> int:
    try:
        return max(1, min(int(weeks), 8))
    except (TypeError, ValueError):
        return 2
