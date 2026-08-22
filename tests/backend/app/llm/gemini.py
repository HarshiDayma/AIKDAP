"""Google Gemini provider — the default LLM for AIKDAP (free tier friendly)."""

from __future__ import annotations

import asyncio
from typing import Optional

from app.core.config import Settings
from app.core.exceptions import LLMError, LLMNotConfiguredError
from app.core.logging import get_logger
from app.llm.base import LLMProvider, LLMResult

logger = get_logger(__name__)


class GeminiProvider(LLMProvider):
    name = "gemini"

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._client = None
        # Bounds how many Gemini calls run at once across all agents so a
        # deep-dive run (many summaries) does not blow through free-tier RPM.
        self._semaphore = asyncio.Semaphore(max(1, settings.LLM_MAX_CONCURRENCY))

    def is_configured(self) -> bool:
        return bool(self._settings.GEMINI_API_KEY)

    def _get_client(self):
        if self._client is None:
            from google import genai

            self._client = genai.Client(api_key=self._settings.GEMINI_API_KEY)
        return self._client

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

        from google.genai import types
        from google.genai import errors as genai_errors

        client = self._get_client()
        config = types.GenerateContentConfig(
            system_instruction=system,
            temperature=temperature if temperature is not None else self._settings.LLM_TEMPERATURE,
            max_output_tokens=max_tokens or self._settings.LLM_MAX_OUTPUT_TOKENS,
            response_mime_type="application/json" if json_mode else "text/plain",
        )

        models_to_try = [self._settings.GEMINI_MODEL, self._settings.GEMINI_FALLBACK_MODEL]
        last_error: Optional[Exception] = None

        async with self._semaphore:
            for model in models_to_try:
                try:
                    response = await asyncio.wait_for(
                        client.aio.models.generate_content(
                            model=model,
                            contents=prompt,
                            config=config,
                        ),
                        timeout=self._settings.LLM_TIMEOUT_SECONDS,
                    )
                except asyncio.TimeoutError as exc:
                    last_error = exc
                    logger.warning("llm.timeout", provider=self.name, model=model)
                    continue
                except genai_errors.ClientError as exc:
                    last_error = exc
                    status = getattr(exc, "code", None)
                    logger.warning("llm.client_error", provider=self.name, model=model, status=status)
                    # 429/503 on the primary model: fall back to the lighter model.
                    if status in (429, 503) and model != models_to_try[-1]:
                        continue
                    raise LLMError(f"Gemini request failed: {exc}") from exc
                except Exception as exc:  # noqa: BLE001 — surfaced as a domain error
                    last_error = exc
                    logger.warning("llm.error", provider=self.name, model=model, error=str(exc)[:200])
                    continue

                text = (response.text or "").strip()
                usage = getattr(response, "usage_metadata", None)
                return LLMResult(
                    text=text,
                    provider=self.name,
                    model=model,
                    input_tokens=getattr(usage, "prompt_token_count", 0) or 0,
                    output_tokens=getattr(usage, "candidates_token_count", 0) or 0,
                )

        raise LLMError(f"Gemini request failed after retries: {last_error}")
