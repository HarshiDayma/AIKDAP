"""OpenAI provider — plugged in through the same `LLMProvider` protocol as Gemini.

Uses raw HTTP via the shared `HttpClient` rather than the `openai` SDK, so the
LLM layer has no extra hard dependency beyond the default provider's SDK.
"""

from __future__ import annotations

from typing import Optional

from app.core.config import Settings
from app.core.exceptions import ExternalServiceError, LLMError, LLMNotConfiguredError
from app.core.http import HttpClient
from app.llm.base import LLMProvider, LLMResult


class OpenAIProvider(LLMProvider):
    name = "openai"

    def __init__(self, settings: Settings, http: HttpClient) -> None:
        self._settings = settings
        self._http = http

    def is_configured(self) -> bool:
        return bool(self._settings.OPENAI_API_KEY)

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

        messages = []
        if system:
            messages.append({"role": "system", "content": system})
        messages.append({"role": "user", "content": prompt})

        body: dict = {
            "model": self._settings.OPENAI_MODEL,
            "messages": messages,
            "temperature": temperature if temperature is not None else self._settings.LLM_TEMPERATURE,
            "max_tokens": max_tokens or self._settings.LLM_MAX_OUTPUT_TOKENS,
        }
        if json_mode:
            body["response_format"] = {"type": "json_object"}

        try:
            data = await self._http.post_json(
                f"{self._settings.OPENAI_BASE_URL}/chat/completions",
                source="openai",
                headers={"Authorization": f"Bearer {self._settings.OPENAI_API_KEY}"},
                json_body=body,
                timeout=self._settings.LLM_TIMEOUT_SECONDS,
                max_retries=1,
            )
        except ExternalServiceError as exc:
            raise LLMError(f"OpenAI request failed: {exc.message}") from exc

        choice = (data.get("choices") or [{}])[0]
        text = ((choice.get("message") or {}).get("content") or "").strip()
        usage = data.get("usage") or {}
        return LLMResult(
            text=text,
            provider=self.name,
            model=data.get("model", self._settings.OPENAI_MODEL),
            input_tokens=usage.get("prompt_tokens", 0),
            output_tokens=usage.get("completion_tokens", 0),
        )
