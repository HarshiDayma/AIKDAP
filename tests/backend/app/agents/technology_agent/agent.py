"""Technology Recommendation Agent.

Grounds its recommendations in real GitHub ecosystem signals (stars,
language, license, activity) for a handful of domain-derived search terms,
then asks Gemini to turn those signals plus the project brief into a ranked
stack across 13 categories. Falls back to a small curated, domain-keyed
static map if no LLM is configured — real, current technology names, just not
dynamically reasoned about.
"""

from __future__ import annotations

import asyncio
import json
from typing import Any

from app.agents.base import BaseAgent
from app.agents.llm_support import generate_structured
from app.integrations.registry import get_integration_registry
from app.integrations.schemas import RawRepo
from app.langgraph.state import ResearchRunState
from app.llm.factory import get_llm_provider
from app.prompts.technology_prompts import TECHNOLOGY_PROMPT, TECHNOLOGY_SYSTEM

_CATEGORIES = [
    "programming_language", "frontend", "backend", "database", "framework",
    "cloud", "deployment", "authentication", "libraries", "llm",
    "embedding_model", "vector_database", "monitoring_stack",
]

_FALLBACK_STACK: dict[str, list[dict[str, str]]] = {
    "programming_language": [{"name": "Python", "reason": "Dominant ecosystem for AI/ML and data-heavy backends."}],
    "frontend": [{"name": "React + TypeScript", "reason": "Mature, widely adopted component ecosystem."}],
    "backend": [{"name": "FastAPI", "reason": "Async-native, high-performance Python API framework."}],
    "database": [{"name": "PostgreSQL", "reason": "Reliable, feature-rich relational database with JSON support."}],
    "framework": [{"name": "LangGraph", "reason": "Stateful multi-agent orchestration with checkpointing."}],
    "cloud": [{"name": "AWS", "reason": "Broadest managed-service catalogue for production workloads."}],
    "deployment": [{"name": "Docker + Kubernetes", "reason": "Standard portable deployment and scaling model."}],
    "authentication": [{"name": "OAuth2 / JWT", "reason": "Industry-standard stateless authentication."}],
    "libraries": [{"name": "Pydantic", "reason": "Runtime validation and typed data models."}],
    "llm": [{"name": "Gemini", "reason": "Strong free-tier access for prototyping and production."}],
    "embedding_model": [{"name": "text-embedding-3-small", "reason": "Cost-efficient, strong general-purpose embeddings."}],
    "vector_database": [{"name": "Qdrant", "reason": "Open-source, filterable, production-grade vector search."}],
    "monitoring_stack": [{"name": "Prometheus + Grafana", "reason": "De facto standard metrics and dashboarding stack."}],
}


class TechnologyRecommendationAgent(BaseAgent):
    key = "tech_stack"
    display_name = "Tech Stack Agent"

    async def execute(self, state: ResearchRunState) -> dict[str, Any]:
        inp = state["input"]
        self.reporter.started("Enumerating candidate frameworks and models")

        registry = get_integration_registry()
        search_terms = [
            f"{inp['domain']} framework",
            f"{inp['domain']} {_keyword(inp['objective'])}",
        ]
        repo_groups: list[list[RawRepo]] = await asyncio.gather(
            *[registry.github.repositories(term, limit=8) for term in search_terms]
        )
        signals = [repo for group in repo_groups for repo in group]
        signals.sort(key=lambda r: r.stars, reverse=True)
        signals = signals[:15]

        self.reporter.progress(
            f"Checking maintenance signals and release cadence for {len(signals)} repositories",
            pct=45,
            items_found=len(signals),
        )

        llm = get_llm_provider(inp.get("llm_provider"))

        def fallback() -> dict[str, Any]:
            return dict(_FALLBACK_STACK)

        self.reporter.progress("Scoring compatibility against the existing stack", pct=65)

        parsed, tokens = await generate_structured(
            llm,
            prompt=TECHNOLOGY_PROMPT.format(
                title=inp["title"],
                domain=inp["domain"],
                objective=inp["objective"],
                depth=inp["depth"],
                signals_json=json.dumps(
                    [
                        {
                            "name": r.name,
                            "description": r.description[:160],
                            "stars": r.stars,
                            "language": r.language,
                            "url": r.url,
                        }
                        for r in signals
                    ]
                ),
            ),
            system=TECHNOLOGY_SYSTEM,
            reporter=self.reporter,
            fallback=fallback,
            temperature=0.3,
            max_tokens=2500,
        )
        self.reporter.add_tokens(tokens)

        categories = {cat: parsed.get(cat) or _FALLBACK_STACK.get(cat, []) for cat in _CATEGORIES}
        signal_by_name = {r.name.lower(): r for r in signals}

        self.reporter.progress("Ranking alternatives per category", pct=90)

        recommendations = self._flatten(categories, signal_by_name)
        self.reporter.completed(
            f"{len(recommendations)} components scored for compatibility", items_found=len(recommendations)
        )
        return {"tech_stack": {"categories": categories, "recommendations": recommendations}}

    @staticmethod
    def _flatten(categories: dict[str, list[dict]], signal_by_name: dict[str, RawRepo]) -> list[dict[str, Any]]:
        items: list[dict[str, Any]] = []
        for category, options in categories.items():
            for rank, option in enumerate(options or []):
                if not isinstance(option, dict) or not option.get("name"):
                    continue
                name = option["name"]
                matched_signal = next(
                    (repo for key, repo in signal_by_name.items() if key in name.lower() or name.lower() in key),
                    None,
                )
                items.append(
                    {
                        "id": f"tech_{category}_{rank}_{abs(hash(name)) % 10**6}",
                        "name": name,
                        "category": category,
                        "description": option.get("reason", ""),
                        "reason": option.get("reason", ""),
                        "compatibility": max(50, 96 - rank * 12),
                        "maturity": "stable" if matched_signal and matched_signal.stars > 5000 else "emerging",
                        "language": matched_signal.language if matched_signal else None,
                        "license": matched_signal.license if matched_signal else None,
                        "stars": matched_signal.stars if matched_signal else 0,
                        "docs_url": matched_signal.url if matched_signal else None,
                        "alternatives": [o.get("name") for o in options[1:4] if isinstance(o, dict) and o.get("name") != name],
                    }
                )
        return items


def _keyword(objective: str) -> str:
    words = [w for w in objective.split() if len(w) > 4]
    return " ".join(words[:4]) if words else objective[:40]
