"""Shared Pydantic base.

Every response schema serializes to the exact camelCase shape
`frontend/src/types/index.ts` defines, while the Python side stays
snake_case. FastAPI's default `response_model_by_alias=True` means routes
need no special handling — returning a `CamelModel` just works.
"""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel


class CamelModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
    )
