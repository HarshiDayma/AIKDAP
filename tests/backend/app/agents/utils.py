"""Small, dependency-free helpers shared across agents: de-duplication,
keyword overlap scoring, and text truncation. Deliberately simple — these back
deterministic fallbacks, not the AI-generated content.
"""

from __future__ import annotations

import re
from typing import Iterable, TypeVar

T = TypeVar("T")

_STOPWORDS = {
    "the", "a", "an", "of", "for", "and", "or", "in", "on", "to", "with", "is",
    "are", "using", "use", "based", "via", "into", "how", "what", "this", "that",
    "from", "by", "as", "at", "be", "can", "will", "their", "its", "it",
}


def tokenize(text: str) -> set[str]:
    words = re.findall(r"[a-zA-Z][a-zA-Z0-9\-]{2,}", text.lower())
    return {w for w in words if w not in _STOPWORDS}


def keyword_overlap_score(query: str, *fields: str) -> float:
    """0.0-1.0 — fraction of query keywords present in the combined fields."""
    query_terms = tokenize(query)
    if not query_terms:
        return 0.0
    haystack = tokenize(" ".join(f for f in fields if f))
    if not haystack:
        return 0.0
    matched = query_terms & haystack
    return len(matched) / len(query_terms)


def dedupe_by_key(items: Iterable[T], key_fn) -> list[T]:
    """Keeps the first occurrence per key, preserving input order."""
    seen: set[str] = set()
    result: list[T] = []
    for item in items:
        key = key_fn(item)
        if key in seen:
            continue
        seen.add(key)
        result.append(item)
    return result


def truncate_words(text: str, max_words: int) -> str:
    words = text.split()
    if len(words) <= max_words:
        return text
    return " ".join(words[:max_words]) + "…"
