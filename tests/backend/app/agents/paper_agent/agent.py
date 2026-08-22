"""Paper Search Agent.

Fans out across five free scholarly APIs (arXiv, Semantic Scholar, Crossref,
CORE, OpenAlex), merges and de-duplicates the results, scores them
deterministically, then spends a bounded Gemini budget writing a summary,
advantages/limitations and a refined relevance score for the top candidates
only. Every paper returned is a real record from a real API — nothing here is
templated or invented; the LLM step only *describes* what was retrieved.
"""

from __future__ import annotations

import asyncio
import json
import uuid
from typing import Any

from app.agents.base import BaseAgent
from app.agents.llm_support import generate_structured
from app.agents.paper_agent.code_links import enrich_code_urls
from app.agents.paper_agent.scoring import merge_and_dedupe, score_paper
from app.agents.utils import truncate_words
from app.core.cache import cache_service
from app.core.http import http_client
from app.integrations.registry import get_integration_registry
from app.integrations.schemas import RawPaper
from app.langgraph.state import ResearchRunState
from app.llm.factory import get_llm_provider
from app.prompts.paper_prompts import BATCH_PAPER_SUMMARY_PROMPT, PAPER_SUMMARY_SYSTEM

_CODE_ENRICH_TOP_N = 12
_LLM_BATCH_SIZE = 6


class PaperSearchAgent(BaseAgent):
    key = "paper_search"
    display_name = "Paper Search Agent"

    async def execute(self, state: ResearchRunState) -> dict[str, Any]:
        inp = state["input"]
        queries = [inp["objective"]] + list(state.get("subqueries") or [])
        # Depth already bounded query count at the orchestrator; cap again defensively.
        queries = queries[:7]

        self.reporter.started(f"Querying {len(queries)} search angle(s) across 5 scholarly sources")

        registry = get_integration_registry()
        per_query_limit = max(6, inp["paper_limit"] // max(1, len(queries)) + 4)
        year_from = inp.get("year_from")

        fetch_tasks = [
            source.search(query, limit=per_query_limit, year_from=year_from)
            for query in queries
            for source in registry.paper_sources
        ]
        raw_groups: list[list[RawPaper]] = await asyncio.gather(*fetch_tasks)
        total_fetched = sum(len(group) for group in raw_groups)

        self.reporter.progress(
            f"Retrieved {total_fetched} raw results — deduplicating and scoring",
            pct=45,
            log=f"arXiv + Semantic Scholar + OpenAlex + Crossref + CORE returned {total_fetched} raw hits",
        )

        merged = merge_and_dedupe(raw_groups)
        if inp.get("min_citations"):
            # Never filter everything away — relax the floor if it would empty the set.
            floored = [p for p in merged if p.citation_count >= inp["min_citations"]]
            merged = floored if len(floored) >= 5 else merged

        scored = sorted(
            ((score_paper(p, inp["objective"], inp["title"]), p) for p in merged),
            key=lambda pair: pair[0],
            reverse=True,
        )
        top = scored[: inp["paper_limit"]]

        self.reporter.progress(
            f"Scoring relevance for {len(top)} candidates from {len({p.source for _, p in top})} sources",
            pct=60,
            items_found=len(top),
        )

        code_url_by_paper: dict[int, str] = {}
        if top:
            enrich_slice = top[:_CODE_ENRICH_TOP_N]
            code_urls = await enrich_code_urls(
                [p.url for _, p in enrich_slice],
                http=http_client,
                cache=cache_service,
                settings=self.settings,
            )
            code_url_by_paper = {id(p): url for (_, p), url in zip(enrich_slice, code_urls) if url}

            if inp.get("include_code_only"):
                with_code = [(score, p) for score, p in top if id(p) in code_url_by_paper]
                # Only apply the filter if it leaves a usable result set — an empty
                # library beats hiding every paper because none had a discoverable repo.
                if len(with_code) >= 3:
                    top = with_code

        self.reporter.progress(
            "Extracting key findings and methodologies",
            pct=75,
            log="Enriched top candidates with linked code repositories",
        )

        summaries, tokens = await self._summarize(inp, top)
        self.reporter.add_tokens(tokens)

        papers = [
            self._to_paper_dict(paper, relevance, summaries.get(str(index)), code_url_by_paper.get(id(paper)))
            for index, (relevance, paper) in enumerate(top)
        ]

        self.reporter.completed(
            f"{len(papers)} papers kept after relevance filtering", items_found=len(papers)
        )
        return {"papers": papers}

    async def _summarize(
        self, inp: dict[str, Any], top: list[tuple[float, RawPaper]]
    ) -> tuple[dict[str, dict], int]:
        """Gemini-generated summary/advantages/limitations for the top N papers
        (bounded by research depth) — the rest keep their heuristic relevance
        score and an abstract-derived summary."""
        limit = self.settings.summary_limit_for(inp["depth"])
        batch = top[:limit]
        if not batch:
            return {}, 0

        llm = get_llm_provider(inp.get("llm_provider"))
        results: dict[str, dict] = {}
        total_tokens = 0

        for start in range(0, len(batch), _LLM_BATCH_SIZE):
            chunk = batch[start : start + _LLM_BATCH_SIZE]
            payload = [
                {
                    "id": str(start + i),
                    "title": paper.title,
                    "abstract": truncate_words(paper.abstract, 220),
                    "year": paper.year,
                }
                for i, (_score, paper) in enumerate(chunk)
            ]

            def fallback(chunk=chunk, offset=start) -> list[dict[str, Any]]:
                return [
                    {
                        "id": str(offset + i),
                        "summary": truncate_words(paper.abstract, 42),
                        "advantages": [],
                        "limitations": [],
                        "relevance": score,
                        "key_findings": [],
                        "methodologies": [],
                    }
                    for i, (score, paper) in enumerate(chunk)
                ]

            parsed, tokens = await generate_structured(
                llm,
                prompt=BATCH_PAPER_SUMMARY_PROMPT.format(
                    title=inp["title"],
                    objective=inp["objective"],
                    domain=inp["domain"],
                    papers_json=json.dumps(payload),
                ),
                system=PAPER_SUMMARY_SYSTEM,
                reporter=self.reporter,
                fallback=fallback,
                temperature=0.25,
                max_tokens=3000,
            )
            total_tokens += tokens

            # The model sometimes wraps the array in {"items": [...]} despite the
            # prompt asking for a bare array — accept both shapes defensively.
            items = parsed if isinstance(parsed, list) else (parsed or {}).get("items", [])
            for item in items:
                if isinstance(item, dict) and "id" in item:
                    results[str(item["id"])] = item

            self.reporter.progress(
                f"Summarised {min(start + len(chunk), len(batch))}/{len(batch)} top papers",
                pct=80 + int(15 * (start + len(chunk)) / max(1, len(batch))),
            )

        return results, total_tokens

    @staticmethod
    def _to_paper_dict(
        paper: RawPaper, heuristic_score: float, summary: dict | None, code_url: str | None
    ) -> dict[str, Any]:
        summary = summary or {}
        relevance = summary.get("relevance")
        relevance = int(relevance) if isinstance(relevance, (int, float)) else int(heuristic_score)

        return {
            "id": f"paper_{uuid.uuid4().hex[:12]}",
            "title": paper.title,
            "authors": paper.authors[:12],
            "year": paper.year or 0,
            "venue": paper.venue or paper.publisher or "Unknown venue",
            "citations": paper.citation_count,
            "relevance": max(0, min(100, relevance)),
            "abstract": paper.abstract,
            "key_findings": summary.get("key_findings") or [],
            "methodologies": summary.get("methodologies") or [],
            "datasets_used": [],
            "limitations": summary.get("limitations") or [],
            "code_url": code_url,
            "pdf_url": paper.pdf_url,
            "doi": paper.doi,
            "open_access": paper.open_access,
            "tags": [t for t in [paper.research_area] if t],
            "publisher": paper.publisher,
            "source": paper.source,
            "summary": summary.get("summary") or truncate_words(paper.abstract, 45),
            "advantages": summary.get("advantages") or [],
        }
