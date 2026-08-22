"""Settings routes — named `settings_api` to avoid clashing with
`app.core.config`'s `settings` singleton import convention used everywhere
else in the codebase."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import get_owner_id, get_settings_service
from app.schemas.enums import ApiKeyProvider
from app.schemas.settings import SaveApiKeyRequest, UserSettings, UserSettingsUpdate
from app.services.settings_service import SettingsService

router = APIRouter(prefix="/settings", tags=["Settings"])


@router.get("", response_model=UserSettings)
async def get_settings_route(
    owner_id: str = Depends(get_owner_id),
    service: SettingsService = Depends(get_settings_service),
):
    return await service.get(owner_id)


@router.patch("", response_model=UserSettings)
async def update_settings_route(
    payload: UserSettingsUpdate,
    owner_id: str = Depends(get_owner_id),
    service: SettingsService = Depends(get_settings_service),
):
    return await service.update(owner_id, payload)


@router.put("/api-keys/{provider}", response_model=UserSettings)
async def save_api_key(
    provider: ApiKeyProvider,
    payload: SaveApiKeyRequest,
    owner_id: str = Depends(get_owner_id),
    service: SettingsService = Depends(get_settings_service),
):
    return await service.save_api_key(owner_id, provider, payload.key)
