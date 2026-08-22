"""Internet Research Agent.

Pulls current signal from GitHub (repositories), Hacker News and Stack
Overflow (developer community), and dev.to (technical blogs) — four free,
keyless-or-optional-key APIs — then asks Gemini to synthesise the raw source
list into trends/adoption/applications/challenges/future-scope, grounded only
in what was actually retrieved.
"""

from __future__ import annotations

import asyncio
import json
from typing import Any

from app.agents.base import BaseAgent
from app.agents.llm_support import generate_structured
from app.agents.utils import dedupe_by_key, truncate_words
from app.integrations.registry import get_integration_registry
from app.integrations.schemas import RawWebResult
from app.langgraph.state import ResearchRunState
from app.llm.factory import get_llm_provider
from app.prompts.internet_prompts import INTERNET_SYNTHESIS_PROMPT, INTERNET_SYNTHESIS_SYSTEM

_SOURCE_TYPE_LABEL = {
    "github": "GitHub Repositories",
    "community": "Developer Communities",
    "blog": "Technical Blogs",
    "docs": "Official Documentation",
    "news": "Industry News",
    "article": "Research Articles",
}


class InternetResearchAgent(BaseAgent):
    key = "internet_research"
    display_name = "Internet Research Agent"

    async def execute(self, state: ResearchRunState) -> dict[str, Any]:
        inp = state["input"]
        queries = [inp["objective"], f"{inp['domain']} {inp['title']}"] + list(
            (state.get("subqueries") or [])[:2]
        )

        self.reporter.started("Resolving authoritative sources for the domain")

        registry = get_integration_registry()
        per_query_limit = max(5, self.settings.summary_limit_for(inp["depth"]) // 2)

        fetch_tasks = [
            source.search(query, limit=per_query_limit)
            for query in queries
            for source in registry.web_sources
        ]
        groups: list[list[RawWebResult]] = await asyncio.gather(*fetch_tasks)
        flattened = [item for group in groups for item in group]

        self.reporter.progress(
            f"Crawling {len(flattened)} candidate sources across GitHub, Hacker News, "
            f"Stack Overflow and dev.to",
            pct=45,
            items_found=len(flattened),
        )

        deduped = dedupe_by_key(flattened, key_fn=lambda r: r.dedupe_key())
        deduped.sort(key=lambda r: r.score, reverse=True)
        cap = self.settings.summary_limit_for(inp["depth"])
        top = deduped[:cap]

        self.reporter.progress(
            "Stripping boilerplate and extracting main content",
            pct=60,
            items_found=len(top),
            log=f"Kept {len(top)} of {len(deduped)} deduplicated sources after ranking",
        )

        llm = get_llm_provider(inp.get("llm_provider"))
        sources_payload = [
            {
                "title": r.title,
                "url": r.url,
                "source_type": r.source_type,
                "snippet": truncate_words(r.snippet, 40),
            }
            for r in top
        ]

        def fallback() -> dict[str, Any]:
            titles = [r.title for r in top[:6]]
            return {
                "recent_trends": titles[:3] or ["No sources retrieved for this query."],
                "industry_adoption": titles[3:5] or [],
                "applications": [],
                "challenges": [],
                "future_scope": [],
                "narrative": (
                    "AI synthesis is unavailable (no LLM provider configured); showing raw "
                    "retrieved source titles instead."
                ),
            }

        self.reporter.progress("Cross-checking claims against retrieved papers", pct=75)

        parsed, tokens = await generate_structured(
            llm,
            prompt=INTERNET_SYNTHESIS_PROMPT.format(
                title=inp["title"],
                objective=inp["objective"],
                domain=inp["domain"],
                sources_json=json.dumps(sources_payload),
            ),
            system=INTERNET_SYNTHESIS_SYSTEM,
            reporter=self.reporter,
            fallback=fallback,
            temperature=0.4,
            max_tokens=1800,
        )
        self.reporter.add_tokens(tokens)

        official_links = [
            {"title": r.title, "url": r.url}
            for r in top
            if r.source_type in ("docs", "github") and r.url
        ][:8]
        useful_resources = [
            {"title": r.title, "url": r.url, "source_type": r.source_type} for r in top[:15]
        ]

        result = {
            "recent_trends": parsed.get("recent_trends") or [],
            "industry_adoption": parsed.get("industry_adoption") or [],
            "applications": parsed.get("applications") or [],
            "challenges": parsed.get("challenges") or [],
            "future_scope": parsed.get("future_scope") or [],
            "narrative": parsed.get("narrative") or "",
            "useful_resources": useful_resources,
            "official_links": official_links,
            "source_breakdown": {
                _SOURCE_TYPE_LABEL.get(st, st): sum(1 for r in top if r.source_type == st)
                for st in {r.source_type for r in top}
            },
        }

        self.reporter.completed(f"{len(top)} web sources summarised and de-duplicated", items_found=len(top))
        return {"web_research": result}
