"""Shared LLM-calling helper for agents.

Every agent that asks Gemini for structured JSON goes through this so the
"no API key configured" and "model returned malformed JSON" cases are handled
identically everywhere: log it, fall back to a deterministic result built from
the real retrieved data, and keep the run going. A research run must never
fail outright just because narrative synthesis is unavailable — the
underlying papers/datasets/sources are still 100% real.
"""

from __future__ import annotations

from typing import Any, Callable

from app.core.exceptions import LLMError, LLMNotConfiguredError
from app.core.logging import get_logger
from app.langgraph.events import AgentReporter
from app.llm.base import LLMProvider
from app.llm.json_utils import extract_json

logger = get_logger(__name__)


async def generate_structured(
    llm: LLMProvider,
    *,
    prompt: str,
    system: str,
    reporter: AgentReporter,
    fallback: Callable[[], Any],
    temperature: float | None = None,
    max_tokens: int | None = None,
) -> tuple[Any, int]:
    """Returns (parsed_json_or_fallback, tokens_used). Never raises.

    `fallback` may return a dict or a list — whichever shape the caller's
    prompt asks the model for."""
    if not llm.is_configured():
        logger.info("llm.not_configured", provider=llm.name)
        return fallback(), 0

    try:
        result = await llm.generate(
            prompt,
            system=system,
            temperature=temperature,
            max_tokens=max_tokens,
            json_mode=True,
        )
    except LLMNotConfiguredError:
        return fallback(), 0
    except LLMError as exc:
        logger.warning("llm.generation_failed", provider=llm.name, error=exc.message)
        return fallback(), 0

    parsed = extract_json(result.text)
    if parsed is None:
        logger.warning("llm.unparseable_response", provider=llm.name, chars=len(result.text))
        return fallback(), result.total_tokens

    return parsed, result.total_tokens
