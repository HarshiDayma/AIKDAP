"""LLM provider factory — Factory pattern.

`get_llm_provider("gemini" | "openai" | "anthropic")` is the only place that
knows which concrete class backs a provider name. Adding a fourth provider
means adding one entry here; nothing else in the codebase changes.
"""

from __future__ import annotations

from functools import lru_cache

from app.core.config import get_settings
from app.core.http import http_client
from app.llm.anthropic_provider import AnthropicProvider
from app.llm.base import LLMProvider
from app.llm.gemini import GeminiProvider
from app.llm.openai_provider import OpenAIProvider


@lru_cache
def _build_providers() -> dict[str, LLMProvider]:
    settings = get_settings()
    return {
        "gemini": GeminiProvider(settings),
        "openai": OpenAIProvider(settings, http_client),
        "anthropic": AnthropicProvider(settings, http_client),
    }


def get_llm_provider(name: str | None = None) -> LLMProvider:
    settings = get_settings()
    key = (name or settings.LLM_PROVIDER).lower()
    providers = _build_providers()
    if key not in providers:
        raise ValueError(f"Unknown LLM provider '{key}'. Available: {sorted(providers)}")
    return providers[key]


def default_llm_provider() -> LLMProvider:
    return get_llm_provider(get_settings().LLM_PROVIDER)
