"""Anthropic (Claude) provider — same `LLMProvider` protocol, raw HTTP transport."""

from __future__ import annotations

from typing import Optional

from app.core.config import Settings
from app.core.exceptions import ExternalServiceError, LLMError, LLMNotConfiguredError
from app.core.http import HttpClient
from app.llm.base import LLMProvider, LLMResult


class AnthropicProvider(LLMProvider):
    name = "anthropic"

    def __init__(self, settings: Settings, http: HttpClient) -> None:
        self._settings = settings
        self._http = http

    def is_configured(self) -> bool:
        return bool(self._settings.ANTHROPIC_API_KEY)

    async def generate(
        self,
        prompt: str,
        *,
        system: Optional[str] = None,
        temperature: Optional[float] = None,
        max_tokens: Optional[int] = None,
        json_mode: bool = False,
    ) -> LLMResult:
        if not self.is_configured():
            raise LLMNotConfiguredError(self.name)

        body: dict = {
            "model": self._settings.ANTHROPIC_MODEL,
            "max_tokens": max_tokens or self._settings.LLM_MAX_OUTPUT_TOKENS,
            "temperature": temperature if temperature is not None else self._settings.LLM_TEMPERATURE,
            "messages": [{"role": "user", "content": prompt}],
        }
        if system:
            body["system"] = system

        try:
            data = await self._http.post_json(
                f"{self._settings.ANTHROPIC_BASE_URL}/messages",
                source="anthropic",
                headers={
                    "x-api-key": self._settings.ANTHROPIC_API_KEY or "",
                    "anthropic-version": "2023-06-01",
                },
                json_body=body,
                timeout=self._settings.LLM_TIMEOUT_SECONDS,
                max_retries=1,
            )
        except ExternalServiceError as exc:
            raise LLMError(f"Anthropic request failed: {exc.message}") from exc

        blocks = data.get("content") or []
        text = "".join(block.get("text", "") for block in blocks if block.get("type") == "text").strip()
        usage = data.get("usage") or {}
        return LLMResult(
            text=text,
            provider=self.name,
            model=data.get("model", self._settings.ANTHROPIC_MODEL),
            input_tokens=usage.get("input_tokens", 0),
            output_tokens=usage.get("output_tokens", 0),
        )
