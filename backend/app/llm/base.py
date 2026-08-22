"""LLM provider abstraction.

Every agent depends on this protocol, never on a concrete SDK. Swapping Gemini
for OpenAI or Claude is a config change (`LLM_PROVIDER`) plus a factory entry —
no agent or service code changes.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Optional


@dataclass
class LLMMessage:
    role: str  # "system" | "user" | "assistant"
    content: str


@dataclass
class LLMResult:
    text: str
    provider: str
    model: str
    input_tokens: int = 0
    output_tokens: int = 0
    raw: Optional[dict] = field(default=None, repr=False)

    @property
    def total_tokens(self) -> int:
        return self.input_tokens + self.output_tokens


class LLMProvider(ABC):
    """Minimal surface every provider must implement."""

    name: str

    @abstractmethod
    async def generate(
        self,
        prompt: str,
        *,
        system: Optional[str] = None,
        temperature: Optional[float] = None,
        max_tokens: Optional[int] = None,
        json_mode: bool = False,
    ) -> LLMResult:
        """Single-turn completion. `json_mode` asks the provider to emit valid JSON."""
        raise NotImplementedError

    @abstractmethod
    def is_configured(self) -> bool:
        """True when the credential required to call this provider is present."""
        raise NotImplementedError
