"""Deterministic relevance scoring and de-duplication for retrieved papers.

Runs before any LLM call so the (bounded, costed) summarisation step only
spends tokens on the papers most likely to matter.
"""

from __future__ import annotations

import math
from datetime import datetime

from app.agents.utils import keyword_overlap_score
from app.integrations.schemas import RawPaper


def score_paper(paper: RawPaper, objective: str, title: str) -> float:
    """0-100 heuristic blending topical overlap, citation signal and recency."""
    overlap = keyword_overlap_score(f"{title} {objective}", paper.title, paper.abstract)

    citation_signal = math.log1p(paper.citation_count) / math.log1p(2000)  # saturates around 2k citations
    citation_signal = min(citation_signal, 1.0)

    current_year = datetime.utcnow().year
    if paper.year:
        age = max(0, current_year - paper.year)
        recency_signal = max(0.0, 1.0 - age / 12)  # linear falloff over ~12 years
    else:
        recency_signal = 0.3

    score = 0.55 * overlap + 0.30 * citation_signal + 0.15 * recency_signal
    return round(score * 100, 1)


def merge_and_dedupe(groups: list[list[RawPaper]]) -> list[RawPaper]:
    """Flattens per-source results, keeping the richest record per duplicate
    (same DOI or same normalized title+year) — richest meaning highest
    citation count, since that copy usually carries the most complete metadata."""
    best: dict[str, RawPaper] = {}
    for group in groups:
        for paper in group:
            if not paper.title or not paper.abstract:
                continue
            key = paper.dedupe_key()
            existing = best.get(key)
            if existing is None or paper.citation_count > existing.citation_count:
                best[key] = paper
    return list(best.values())
