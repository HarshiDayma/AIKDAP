"""Serves the files `ExportService` writes to `EXPORT_DIR`."""

from __future__ import annotations

import mimetypes
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse

from app.core.config import Settings, get_settings

router = APIRouter(prefix="/exports", tags=["Exports"])


@router.get("/{filename}")
async def download_export(filename: str, settings: Settings = Depends(get_settings)):
    # Reject path traversal outright — this only ever serves flat filenames
    # this same service generated.
    if "/" in filename or "\\" in filename or ".." in filename:
        raise HTTPException(status_code=400, detail="Invalid filename")

    path = Path(settings.EXPORT_DIR) / filename
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Export not found")

    media_type = mimetypes.guess_type(filename)[0] or "application/octet-stream"
    return FileResponse(path, media_type=media_type, filename=filename)
