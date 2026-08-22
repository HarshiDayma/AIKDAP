from __future__ import annotations

from typing import Optional

from app.schemas.base import CamelModel
from app.schemas.enums import ApiKeyProvider, CitationStyle, ConnectionState, ExportFormat, VectorStoreKind
from app.schemas.research import ModelConfig


class ApiKeyEntry(CamelModel):
    provider: ApiKeyProvider
    label: str
    masked_key: Optional[str] = None
    state: ConnectionState
    last_checked_at: Optional[str] = None
    note: str


class VectorStoreStatus(CamelModel):
    kind: VectorStoreKind
    state: ConnectionState
    collection: str
    vectors: int
    dimensions: int
    endpoint: str


class ExportPreferences(CamelModel):
    default_format: ExportFormat
    citation_style: CitationStyle
    include_abstracts: bool
    include_charts: bool
    include_raw_citations: bool


class UserProfile(CamelModel):
    id: str
    name: str
    email: str
    role: str
    organization: str
    avatar_url: Optional[str] = None
    initials: str


class NotificationPreferences(CamelModel):
    email_on_completion: bool
    weekly_digest: bool
    agent_failures: bool


class UserSettings(CamelModel):
    profile: UserProfile
    api_keys: list[ApiKeyEntry]
    vector_store: VectorStoreStatus
    export_preferences: ExportPreferences
    default_model: ModelConfig
    notifications: NotificationPreferences


class UserSettingsUpdate(CamelModel):
    """All-optional partial update — mirrors the frontend's `Partial<UserSettings>`."""

    profile: Optional[UserProfile] = None
    vector_store: Optional[VectorStoreStatus] = None
    export_preferences: Optional[ExportPreferences] = None
    default_model: Optional[ModelConfig] = None
    notifications: Optional[NotificationPreferences] = None


class SaveApiKeyRequest(CamelModel):
    key: str
