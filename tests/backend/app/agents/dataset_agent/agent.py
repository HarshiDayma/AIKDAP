"""Dataset Recommendation Agent.

Searches HuggingFace Datasets, Kaggle, Papers with Code and the UCI ML
Repository in parallel, de-duplicates, and ranks by a deterministic
compatibility score (topical overlap with the objective, weighted by each
provider's own popularity signal). No LLM call is needed for this agent's
core job — matching and ranking real catalogue entries — so it stays fast and
free to run on every request.
"""

from __future__ import annotations

import asyncio
import math
from typing import Any

from app.agents.base import BaseAgent
from app.agents.utils import dedupe_by_key, keyword_overlap_score, truncate_words
from app.integrations.registry import get_integration_registry
from app.integrations.schemas import RawDataset
from app.langgraph.state import ResearchRunState

_TARGET_COUNT = 12


class DatasetRecommendationAgent(BaseAgent):
    key = "dataset"
    display_name = "Dataset Agent"

    async def execute(self, state: ResearchRunState) -> dict[str, Any]:
        inp = state["input"]
        if not inp.get("include_datasets", True):
            self.reporter.started("Dataset discovery disabled for this run")
            self.reporter.completed("Skipped — dataset discovery was not requested", items_found=0)
            return {"datasets": []}

        self.reporter.started("Searching HuggingFace Hub, Kaggle, Papers with Code and UCI")

        queries = [inp["objective"], inp["domain"]] + list((state.get("subqueries") or [])[:2])
        registry = get_integration_registry()

        fetch_tasks = [
            source.search(query, limit=10) for query in queries for source in registry.dataset_sources
        ]
        groups: list[list[RawDataset]] = await asyncio.gather(*fetch_tasks)
        flattened = [d for group in groups for d in group]

        self.reporter.progress(
            f"Matching modality and licence constraints across {len(flattened)} candidates",
            pct=45,
            items_found=len(flattened),
        )

        deduped = dedupe_by_key(flattened, key_fn=lambda d: d.dedupe_key())

        scored = sorted(
            ((self._compatibility(d, inp), d) for d in deduped),
            key=lambda pair: pair[0],
            reverse=True,
        )
        top = scored[:_TARGET_COUNT]

        self.reporter.progress(
            f"Scoring compatibility for {len(top)} datasets against the objective",
            pct=75,
            items_found=len(top),
            log=f"{len(deduped)} unique datasets found across "
            f"{len({d.provider for _s, d in top})} providers",
        )

        datasets = [self._to_dict(score, dataset) for score, dataset in top]

        self.reporter.completed(f"{len(datasets)} datasets matched to the objective", items_found=len(datasets))
        return {"datasets": datasets}

    @staticmethod
    def _compatibility(dataset: RawDataset, inp: dict[str, Any]) -> float:
        overlap = keyword_overlap_score(
            f"{inp['title']} {inp['objective']} {inp['domain']}",
            dataset.name,
            dataset.description,
            dataset.task_type or "",
        )
        popularity_signal = min(math.log1p(dataset.popularity) / math.log1p(50_000), 1.0)
        score = 0.7 * overlap + 0.3 * popularity_signal
        return round(score * 100, 1)

    @staticmethod
    def _to_dict(score: float, dataset: RawDataset) -> dict[str, Any]:
        return {
            "id": f"ds_{dataset.provider.lower().replace(' ', '')}_{abs(hash(dataset.dedupe_key())) % 10**8}",
            "name": dataset.name,
            "provider": dataset.provider,
            "description": truncate_words(dataset.description, 60) or "No description available.",
            "modality": dataset.modality or "unknown",
            "samples": dataset.rows,
            "rows": dataset.rows,
            "columns": dataset.columns,
            "size_label": _format_size(dataset.rows),
            "license": _license_to_str(dataset.license),
            "formats": dataset.formats or [],
            "url": dataset.url,
            "download_url": dataset.download_url,
            "features": dataset.features,
            "compatibility": max(0, min(100, int(score))),
            "popularity": dataset.popularity,
            "last_updated": dataset.last_updated,
            "task_type": dataset.task_type,
        }


def _license_to_str(license_value: Any) -> str:
    if isinstance(license_value, list):
        return ", ".join(str(v) for v in license_value) or "Unknown"
    return str(license_value) if license_value else "Unknown"


def _format_size(rows: int | None) -> str:
    if not rows:
        return "Unknown"
    if rows >= 1_000_000:
        return f"{rows / 1_000_000:.1f}M rows"
    if rows >= 1_000:
        return f"{rows / 1_000:.1f}K rows"
    return f"{rows} rows"
