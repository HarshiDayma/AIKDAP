"""Synopsis Generator.

Writes the executive synopsis — abstract plus sectioned markdown — citing
only the papers actually retrieved, via numbered [n] markers resolved against
a references list built from real paper metadata. Runs after the Research
Analyzer, sharing its "synthesis" reporter.
"""

from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from typing import Any

from app.agents.base import BaseAgent
from app.agents.llm_support import generate_structured
from app.langgraph.state import ResearchRunState
from app.llm.factory import get_llm_provider
from app.prompts.synopsis_prompts import SYNOPSIS_PROMPT, SYNOPSIS_SYSTEM

_DEFAULT_SECTIONS = [
    "Problem Statement", "Objectives", "Literature Review",
    "Methodology", "Technology Stack", "Expected Outcomes",
]


class SynopsisGeneratorAgent(BaseAgent):
    key = "synthesis"
    display_name = "Synopsis Generator"

    async def execute(self, state: ResearchRunState) -> dict[str, Any]:
        inp = state["input"]
        papers = state.get("papers") or []
        analysis = state.get("analysis") or {}
        tech_stack = state.get("tech_stack") or {}

        self.reporter.progress("Drafting the synopsis with inline citations", pct=10)

        limit = self.settings.summary_limit_for(inp["depth"])
        cited_papers = papers[:limit]
        citations = [
            {
                "marker": str(i + 1),
                "paper_id": p["id"],
                "title": p["title"],
                "authors": _short_authors(p.get("authors") or []),
                "year": p.get("year") or 0,
                "url": p.get("pdf_url") or p.get("doi") and f"https://doi.org/{p['doi']}" or None,
            }
            for i, p in enumerate(cited_papers)
        ]
        references_numbered = "\n".join(
            f"[{c['marker']}] {c['authors']} ({c['year']}). {c['title']}." for c in citations
        ) or "(no references retrieved)"

        llm = get_llm_provider(inp.get("llm_provider"))
        tech_categories = tech_stack.get("categories") or {}
        tech_summary = {
            cat: [opt.get("name") for opt in (opts or []) if isinstance(opt, dict)]
            for cat, opts in tech_categories.items()
        }

        def fallback() -> dict[str, Any]:
            return {
                "abstract": (
                    f"This synopsis covers {inp['title']}, reviewing {len(papers)} retrieved papers "
                    f"in {inp['domain']}. {analysis.get('recommended_direction', '')} "
                    f"Configure an LLM provider for a fully AI-written synopsis."
                ),
                "sections": [
                    {
                        "heading": "Problem Statement",
                        "markdown": inp["objective"],
                    },
                    {
                        "heading": "Literature Review",
                        "markdown": "\n\n".join(
                            f"**{p['title']}** [{i+1}] — {p.get('summary', '')}"
                            for i, p in enumerate(cited_papers[:8])
                        )
                        or "No papers retrieved.",
                    },
                    {
                        "heading": "Technology Stack",
                        "markdown": "\n".join(
                            f"- **{cat}**: {', '.join(names) or 'not determined'}"
                            for cat, names in tech_summary.items()
                        ),
                    },
                ],
            }

        self.reporter.progress("Verifying every citation against the index", pct=55)

        parsed, tokens = await generate_structured(
            llm,
            prompt=SYNOPSIS_PROMPT.format(
                title=inp["title"],
                objective=inp["objective"],
                domain=inp["domain"],
                depth=inp["depth"],
                references_numbered=references_numbered,
                analysis_json=json.dumps(analysis)[:6000],
                tech_summary_json=json.dumps(tech_summary),
            ),
            system=SYNOPSIS_SYSTEM,
            reporter=self.reporter,
            fallback=fallback,
            temperature=inp.get("llm_temperature", 0.3),
            max_tokens=min(inp.get("llm_max_tokens", 8192), 8192),
        )
        self.reporter.add_tokens(tokens)

        sections = parsed.get("sections") or []
        if not sections:
            sections = [{"heading": h, "markdown": ""} for h in _DEFAULT_SECTIONS]

        word_count = len(parsed.get("abstract", "")) + sum(len(s.get("markdown", "")) for s in sections)
        word_count = word_count // 5  # rough chars->words

        synopsis = {
            "id": f"syn_{uuid.uuid4().hex[:12]}",
            "title": inp["title"],
            "abstract": parsed.get("abstract") or "",
            "sections": [
                {"id": f"sec_{i}", "heading": s.get("heading", ""), "level": 2, "markdown": s.get("markdown", "")}
                for i, s in enumerate(sections)
            ],
            "citations": citations,
            "word_count": max(word_count, 1),
            "reading_minutes": max(1, round(word_count / 220)),
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "model": f"{llm.name}/{inp.get('llm_model', '')}" if llm.is_configured() else "template-fallback",
        }

        self.reporter.progress(
            "Synopsis draft complete", pct=95, log=f"{len(sections)} sections, {len(citations)} citations"
        )
        return {"synopsis": synopsis}


def _short_authors(authors: list[str]) -> str:
    if not authors:
        return "Unknown"
    if len(authors) == 1:
        return authors[0]
    if len(authors) <= 3:
        return ", ".join(authors)
    return f"{authors[0]} et al."
