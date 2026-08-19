"""Research Analyzer.

Runs after every upstream branch has joined. Compares the retrieved papers,
producing a comparison table, pros/cons, research gaps, novel ideas and a
recommended direction — grounded strictly in the papers the Paper Search
Agent actually returned. Reports under the shared "synthesis" agent key.
"""

from __future__ import annotations

import json
from typing import Any

from app.agents.base import BaseAgent
from app.agents.llm_support import generate_structured
from app.agents.utils import truncate_words
from app.langgraph.state import ResearchRunState
from app.llm.factory import get_llm_provider
from app.prompts.analyzer_prompts import ANALYZER_PROMPT, ANALYZER_SYSTEM


class ResearchAnalyzerAgent(BaseAgent):
    key = "synthesis"
    display_name = "Research Analyzer"

    async def execute(self, state: ResearchRunState) -> dict[str, Any]:
        self.reporter.started("All upstream branches joined")
        inp = state["input"]
        papers = state.get("papers") or []

        if not papers:
            self.reporter.progress("No papers were retrieved — skipping comparative analysis", pct=50)
            empty = {
                "comparison": [],
                "pros": [],
                "cons": [],
                "research_gaps": ["No papers were retrieved for this objective."],
                "novel_ideas": [],
                "future_scope": [],
                "recommended_direction": "Broaden the research objective or lower the minimum "
                "citation filter and re-run.",
            }
            return {"analysis": empty}

        self.reporter.progress("Building the shared context window", pct=15)

        limit = self.settings.summary_limit_for(inp["depth"])
        payload = [
            {
                "id": p["id"],
                "title": p["title"],
                "year": p["year"],
                "citations": p["citations"],
                "summary": truncate_words(p.get("summary") or p["abstract"], 60),
                "key_findings": p.get("key_findings") or [],
                "methodologies": p.get("methodologies") or [],
                "limitations": p.get("limitations") or [],
            }
            for p in papers[:limit]
        ]

        self.reporter.progress("Clustering findings into research threads", pct=40)

        llm = get_llm_provider(inp.get("llm_provider"))

        def fallback() -> dict[str, Any]:
            findings = [f for p in payload for f in (p["key_findings"] or [])][:6]
            limitations = [lim for p in payload for lim in (p["limitations"] or [])][:6]
            return {
                "comparison": [
                    {
                        "paper_id": p["id"],
                        "title": p["title"],
                        "strength": (p["key_findings"] or ["Not extracted"])[0],
                        "weakness": (p["limitations"] or ["Not extracted"])[0],
                        "methodology": (p["methodologies"] or ["Not specified"])[0],
                    }
                    for p in payload
                ],
                "pros": findings[:3] or ["Configure an LLM provider for a reasoned pros/cons analysis."],
                "cons": limitations[:3],
                "research_gaps": ["Configure an LLM provider to generate a reasoned gap analysis."],
                "novel_ideas": [],
                "future_scope": [],
                "recommended_direction": (
                    f"{len(papers)} papers were retrieved and ranked by relevance; configure "
                    f"GEMINI_API_KEY for an AI-reasoned literature review."
                ),
            }

        self.reporter.progress("Identifying gaps and contradictions", pct=65)

        parsed, tokens = await generate_structured(
            llm,
            prompt=ANALYZER_PROMPT.format(
                title=inp["title"],
                objective=inp["objective"],
                domain=inp["domain"],
                papers_json=json.dumps(payload),
            ),
            system=ANALYZER_SYSTEM,
            reporter=self.reporter,
            fallback=fallback,
            temperature=0.3,
            max_tokens=4000,
        )
        self.reporter.add_tokens(tokens)

        analysis = {
            "comparison": parsed.get("comparison") or [],
            "pros": parsed.get("pros") or [],
            "cons": parsed.get("cons") or [],
            "research_gaps": parsed.get("research_gaps") or [],
            "novel_ideas": parsed.get("novel_ideas") or [],
            "future_scope": parsed.get("future_scope") or [],
            "recommended_direction": parsed.get("recommended_direction") or "",
        }

        self.reporter.progress(
            f"Literature review complete across {len(payload)} papers",
            pct=95,
            log=f"Identified {len(analysis['research_gaps'])} research gap(s)",
        )
        return {"analysis": analysis}
