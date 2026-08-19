from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional
from enum import Enum


class ProjectStatus(str, Enum):
    DRAFT = "draft"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    ARCHIVED = "archived"


class ResearchDepth(str, Enum):
    BASIC = "basic"
    INTERMEDIATE = "intermediate"
    ADVANCED = "advanced"
    COMPREHENSIVE = "comprehensive"


class ProjectBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    domain: str = Field(..., min_length=1, max_length=100)
    description: Optional[str] = None
    research_depth: ResearchDepth = ResearchDepth.INTERMEDIATE
    publication_year: Optional[int] = Field(None, ge=1900, le=2100)
    preferred_papers: Optional[str] = None
    preferred_dataset_size: Optional[str] = None


class ProjectCreate(ProjectBase):
    pass


class ProjectUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    domain: Optional[str] = Field(None, min_length=1, max_length=100)
    description: Optional[str] = None
    research_depth: Optional[ResearchDepth] = None
    publication_year: Optional[int] = Field(None, ge=1900, le=2100)
    preferred_papers: Optional[str] = None
    preferred_dataset_size: Optional[str] = None
    status: Optional[ProjectStatus] = None
    is_archived: Optional[bool] = None


class ProjectInDB(ProjectBase):
    id: int
    user_id: int
    status: ProjectStatus
    is_archived: bool
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class Project(ProjectInDB):
    pass


class ResearchSessionBase(BaseModel):
    session_name: str = Field(..., min_length=1, max_length=255)
    status: str = "pending"


class ResearchSessionCreate(ResearchSessionBase):
    project_id: int


class ResearchSessionUpdate(BaseModel):
    session_name: Optional[str] = Field(None, min_length=1, max_length=255)
    status: Optional[str] = None
    progress: Optional[int] = Field(None, ge=0, le=100)
    results: Optional[str] = None
    error_message: Optional[str] = None


class ResearchSessionInDB(ResearchSessionBase):
    id: int
    project_id: int
    user_id: int
    progress: int
    results: Optional[str] = None
    error_message: Optional[str] = None
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class ResearchSession(ResearchSessionInDB):
    pass


class PaginatedResponse(BaseModel):
    total: int
    page: int
    page_size: int
    total_pages: int
    items: list
