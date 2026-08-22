"""Maps LangGraph agent output (snake_case, loosely-shaped — some of it came
from LLM JSON) onto the frontend's exact Pydantic schemas.

Two things happen here that don't belong in any single agent:

1. **Enum normalization.** `TechCategory` and `DatasetModality` are closed
   sets on the frontend; the Technology and Dataset agents work with a wider
   internal vocabulary, so it gets folded down here.
2. **Defensive defaults.** LLM JSON and free-API responses occasionally omit
   a field the schema requires as non-null — malformed *items* are dropped
   (logged) rather than failing the whole response.
"""

from __future__ import annotations

import uuid
from typing import Any

from app.core.logging import get_logger
from app.schemas.research import Dataset, Paper, RoadmapPhase, Synopsis, TechStackRecommendation

logger = get_logger(__name__)

# The Technology Agent reasons in 13 categories (per the product spec); the
# frontend's TechCategory type only has 7. Folding here keeps the agent's
# richer vocabulary while guaranteeing a value the UI's category→label table
# actually recognises.
_TECH_CATEGORY_MAP: dict[str, str] = {
    "programming_language": "framework",
    "frontend": "framework",
    "backend": "framework",
    "framework": "framework",
    "authentication": "framework",
    "libraries": "framework",
    "database": "data",
    "cloud": "orchestration",
    "deployment": "orchestration",
    "llm": "model",
    "embedding_model": "model",
    "vector_database": "vector_db",
    "monitoring_stack": "monitoring",
}

_VALID_MODALITIES = {"text", "image", "video", "audio", "tabular", "graph", "multimodal"}
_MODALITY_MAP: dict[str, str] = {
    "nlp": "text", "text-classification": "text", "question-answering": "text",
    "image-classification": "image", "image-to-text": "image", "text-to-image": "image",
    "video-classification": "video", "audio-classification": "audio",
    "speech": "audio", "asr": "audio", "tabular-classification": "tabular",
    "tabular-regression": "tabular", "graph-ml": "graph",
}


def normalize_tech_category(raw: str | None) -> str:
    key = (raw or "").strip().lower()
    return _TECH_CATEGORY_MAP.get(key, "framework")


def normalize_modality(raw: str | None) -> str:
    key = (raw or "").strip().lower()
    if key in _VALID_MODALITIES:
        return key
    return _MODALITY_MAP.get(key, "tabular")


def map_papers(raw_papers: list[dict[str, Any]]) -> list[Paper]:
    results: list[Paper] = []
    for item in raw_papers:
        try:
            results.append(
                Paper.model_validate(
                    {
                        **item,
                        "authors": item.get("authors") or ["Unknown"],
                        "venue": item.get("venue") or "Unknown venue",
                        "abstract": item.get("abstract") or "",
                        "open_access": bool(item.get("open_access")),
                    }
                )
            )
        except Exception as exc:  # noqa: BLE001 — one bad record must not break the response
            logger.warning("mapper.paper_dropped", error=str(exc)[:200], title=item.get("title"))
    return results


def map_datasets(raw_datasets: list[dict[str, Any]]) -> list[Dataset]:
    results: list[Dataset] = []
    for item in raw_datasets:
        try:
            samples = item.get("samples") or item.get("rows") or 0
            results.append(
                Dataset.model_validate(
                    {
                        **item,
                        "samples": samples,
                        "modality": normalize_modality(item.get("modality")),
                        "size_label": item.get("size_label") or "Unknown",
                        "license": item.get("license") or "Unknown",
                        "url": item.get("url") or "",
                        "last_updated": item.get("last_updated") or "",
                        "used_in_papers": item.get("used_in_papers") or 0,
                    }
                )
            )
        except Exception as exc:  # noqa: BLE001
            logger.warning("mapper.dataset_dropped", error=str(exc)[:200], name=item.get("name"))
    return results


def map_tech_stack(tech_stack_state: dict[str, Any] | None) -> list[TechStackRecommendation]:
    recommendations = (tech_stack_state or {}).get("recommendations") or []
    results: list[TechStackRecommendation] = []
    for item in recommendations:
        try:
            results.append(
                TechStackRecommendation.model_validate(
                    {
                        **item,
                        "category": normalize_tech_category(item.get("category")),
                        "language": item.get("language") or "Not language-specific",
                        "license": item.get("license") or "See project",
                        "docs_url": item.get("docs_url") or "",
                        "alternatives": [a for a in (item.get("alternatives") or []) if a],
                    }
                )
            )
        except Exception as exc:  # noqa: BLE001
            logger.warning("mapper.tech_dropped", error=str(exc)[:200], name=item.get("name"))
    return results


def map_roadmap(roadmap_state: dict[str, Any] | None) -> list[RoadmapPhase]:
    phases = (roadmap_state or {}).get("phases") or []
    results: list[RoadmapPhase] = []
    for item in phases:
        try:
            results.append(RoadmapPhase.model_validate(item))
        except Exception as exc:  # noqa: BLE001
            logger.warning("mapper.phase_dropped", error=str(exc)[:200], title=item.get("title"))
    return results


def map_synopsis(synopsis_state: dict[str, Any] | None) -> Synopsis | None:
    if not synopsis_state:
        return None
    citations = [
        {"id": c.get("id") or f"c_{uuid.uuid4().hex[:8]}", **c}
        for c in (synopsis_state.get("citations") or [])
    ]
    try:
        return Synopsis.model_validate({**synopsis_state, "citations": citations})
    except Exception as exc:  # noqa: BLE001
        logger.warning("mapper.synopsis_invalid", error=str(exc)[:300])
        return None
