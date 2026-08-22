"""The Orchestrator node — the graph's entry point.

Expands the research objective into a handful of focused sub-queries the
Paper Search Agent fans out across, then hands off to the four parallel
agents. Query expansion prefers the LLM (sharper, domain-aware sub-queries)
and falls back to a deterministic keyword split when no provider is
configured — the run still proceeds with the raw objective either way.
"""

from __future__ import annotations

import json
from typing import Any

from app.agents.base import BaseAgent
from app.agents.llm_support import generate_structured
from app.agents.utils import tokenize
from app.langgraph.state import ResearchRunState
from app.llm.factory import get_llm_provider

_SYSTEM = (
    "You plan literature-search strategy. Given a research objective, you propose a small "
    "set of focused search queries that together cover its distinct angles."
)

_PROMPT = """Project title: {title}
Domain: {domain}
Objective: {objective}

Propose {count} distinct, focused search queries (3-8 words each) that together cover the \
different angles of this objective — not paraphrases of each other. Return strict JSON, no \
markdown fences:
{{"subqueries": ["...", "..."]}}"""


class OrchestratorAgent(BaseAgent):
    key = "orchestrator"
    display_name = "Orchestrator"

    async def execute(self, state: ResearchRunState) -> dict[str, Any]:
        self.reporter.started("Parsing objective and expanding it into sub-queries")
        inp = state["input"]
        count = self.settings.subquery_limit_for(inp["depth"])

        llm = get_llm_provider(inp.get("llm_provider"))

        def fallback() -> dict[str, Any]:
            terms = sorted(tokenize(f"{inp['title']} {inp['objective']}"))[: count * 2]
            chunks = [terms[i : i + 2] for i in range(0, len(terms), 2)][:count]
            return {"subqueries": [" ".join(chunk) for chunk in chunks if chunk] or [inp["objective"]]}

        self.reporter.progress("Selecting agent set for the requested depth", pct=35)

        parsed, tokens = await generate_structured(
            llm,
            prompt=_PROMPT.format(
                title=inp["title"], domain=inp["domain"], objective=inp["objective"], count=count
            ),
            system=_SYSTEM,
            reporter=self.reporter,
            fallback=fallback,
            temperature=0.4,
            max_tokens=512,
        )
        subqueries = [q for q in (parsed.get("subqueries") or []) if isinstance(q, str) and q.strip()][
            :count
        ]
        if not subqueries:
            subqueries = [inp["objective"]]

        self.reporter.progress(
            "Allocating token budget across agents",
            pct=70,
            tokens_used=tokens,
            log=f"Expanded into {len(subqueries)} sub-quer{'y' if len(subqueries) == 1 else 'ies'}: "
            + json.dumps(subqueries)[:200],
        )
        self.reporter.completed(
            f"Run plan dispatched to 4 parallel agents ({len(subqueries)} sub-queries)",
            items_found=len(subqueries) + 1,
        )
        return {"subqueries": subqueries}
