from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import get_owner_id, get_workspace_service
from app.schemas.workspace import Workspace
from app.services.workspace_service import WorkspaceService

router = APIRouter(prefix="/workspaces", tags=["Workspaces"])


@router.get("", response_model=list[Workspace])
async def list_workspaces(
    owner_id: str = Depends(get_owner_id),
    service: WorkspaceService = Depends(get_workspace_service),
):
    return await service.list(owner_id)
