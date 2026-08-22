"""User settings service.

`UserSettings` is assembled from two real sources: the server's environment
configuration (which providers actually have credentials, what vector store
is configured) and the owner's row in `user_settings` (profile edits, saved
API keys, preferences). Nothing here is a fixture — a provider genuinely
shows "not configured" until its key is actually present.
"""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.core.exceptions import ValidationError
from app.repositories.settings_repository import SettingsRepository
from app.schemas.enums import ApiKeyProvider
from app.schemas.research import ModelConfig
from app.schemas.settings import (
    ApiKeyEntry,
    ExportPreferences,
    NotificationPreferences,
    UserProfile,
    UserSettings,
    UserSettingsUpdate,
    VectorStoreStatus,
)
from app.services import crypto

_DEFAULT_PROVIDER_MODEL = {"gemini": "gemini-2.0-flash", "openai": "gpt-4o-mini", "anthropic": "claude-sonnet-4-20250514"}

_ENV_KEY_ATTR = {
    "gemini": "GEMINI_API_KEY",
    "openai": "OPENAI_API_KEY",
    "anthropic": "ANTHROPIC_API_KEY",
    "semantic_scholar": "SEMANTIC_SCHOLAR_API_KEY",
}

_PROVIDER_NOTES = {
    "openai": "Used if you select OpenAI as the run's model provider.",
    "gemini": "Default LLM — powers paper summaries, synthesis and the synopsis.",
    "anthropic": "Used if you select Anthropic as the run's model provider.",
    "serpapi": "Not used — the Internet Research Agent runs on free GitHub, "
    "Hacker News, Stack Overflow and dev.to APIs instead of a paid search API.",
    "semantic_scholar": "Optional. Raises the unauthenticated rate limit for the Paper Search Agent.",
}


class SettingsService:
    def __init__(self, db: AsyncSession, settings: Settings) -> None:
        self.db = db
        self.settings = settings
        self.repo = SettingsRepository(db)

    async def get(self, owner_id: str) -> UserSettings:
        row = await self.repo.get(owner_id)
        stored_keys: dict = (row.api_keys if row else {}) or {}

        api_keys = []
        for provider in ("openai", "gemini", "anthropic", "serpapi", "semantic_scholar"):
            entry = stored_keys.get(provider) or {}
            plaintext = None
            if entry.get("encrypted"):
                plaintext = crypto.decrypt(entry["encrypted"])
            elif provider in _ENV_KEY_ATTR:
                plaintext = getattr(self.settings, _ENV_KEY_ATTR[provider], None)

            api_keys.append(
                ApiKeyEntry(
                    provider=provider,
                    label=_label(provider),
                    masked_key=crypto.mask(plaintext) if plaintext else None,
                    state="connected" if plaintext else "not_configured",
                    last_checked_at=entry.get("checked_at"),
                    note=_PROVIDER_NOTES[provider],
                )
            )

        profile = (row.profile if row else None) or {
            "id": owner_id,
            "name": self.settings.ANONYMOUS_OWNER_NAME,
            "email": self.settings.ANONYMOUS_OWNER_EMAIL,
            "role": "Researcher",
            "organization": "AIKDAP Workspace",
            "avatar_url": None,
            "initials": "".join(w[0] for w in self.settings.ANONYMOUS_OWNER_NAME.split()[:2]).upper(),
        }

        vector_store = (row.vector_store if row else None) or {
            "kind": self.settings.VECTOR_DB_TYPE,
            # Honest state: retrieval in this build is keyword-overlap over stored
            # papers, not an embedding index — this reflects that truthfully
            # rather than claiming a vector store that isn't actually wired up.
            "state": "not_configured",
            "collection": "aikdap_papers",
            "vectors": 0,
            "dimensions": 0,
            "endpoint": self.settings.QDRANT_URL if self.settings.VECTOR_DB_TYPE == "qdrant" else "in-process",
        }

        export_preferences = (row.export_preferences if row else None) or {
            "default_format": "pdf",
            "citation_style": "ieee",
            "include_abstracts": True,
            "include_charts": True,
            "include_raw_citations": False,
        }

        default_model = (row.default_model if row else None) or {
            "provider": self.settings.LLM_PROVIDER,
            "model": _DEFAULT_PROVIDER_MODEL.get(self.settings.LLM_PROVIDER, self.settings.GEMINI_MODEL),
            "temperature": self.settings.LLM_TEMPERATURE,
            "max_tokens": self.settings.LLM_MAX_OUTPUT_TOKENS,
        }

        notifications = (row.notifications if row else None) or {
            "email_on_completion": True,
            "weekly_digest": False,
            "agent_failures": True,
        }

        return UserSettings(
            profile=UserProfile.model_validate(profile),
            api_keys=api_keys,
            vector_store=VectorStoreStatus.model_validate(vector_store),
            export_preferences=ExportPreferences.model_validate(export_preferences),
            default_model=ModelConfig.model_validate(default_model),
            notifications=NotificationPreferences.model_validate(notifications),
        )

    async def update(self, owner_id: str, patch: UserSettingsUpdate) -> UserSettings:
        fields = {}
        if patch.profile is not None:
            fields["profile"] = patch.profile.model_dump(by_alias=False)
        if patch.vector_store is not None:
            fields["vector_store"] = patch.vector_store.model_dump(by_alias=False)
        if patch.export_preferences is not None:
            fields["export_preferences"] = patch.export_preferences.model_dump(by_alias=False)
        if patch.default_model is not None:
            fields["default_model"] = patch.default_model.model_dump(by_alias=False)
        if patch.notifications is not None:
            fields["notifications"] = patch.notifications.model_dump(by_alias=False)

        if fields:
            await self.repo.upsert(owner_id, **fields)
            await self.db.commit()
        return await self.get(owner_id)

    async def save_api_key(self, owner_id: str, provider: ApiKeyProvider, key: str) -> UserSettings:
        if not key or not key.strip():
            raise ValidationError("API key must not be empty")

        row = await self.repo.get(owner_id)
        stored: dict = dict((row.api_keys if row else {}) or {})
        stored[provider] = {
            "encrypted": crypto.encrypt(key.strip()),
            "checked_at": datetime.now(timezone.utc).isoformat(),
        }
        await self.repo.upsert(owner_id, api_keys=stored)
        await self.db.commit()
        return await self.get(owner_id)


def _label(provider: str) -> str:
    return {
        "openai": "OpenAI",
        "gemini": "Google Gemini",
        "anthropic": "Anthropic Claude",
        "serpapi": "SerpAPI (Web Search)",
        "semantic_scholar": "Semantic Scholar",
    }[provider]
