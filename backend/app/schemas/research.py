"""Response/request schemas for the research API — a direct, field-for-field
mirror of the interfaces in `frontend/src/types/index.ts`. See that file for
the authoritative shape; this module must never drift from it.
"""

from __future__ import annotations

from typing import Optional

from pydantic import Field

from app.schemas.base import CamelModel
from app.schemas.enums import (
    AgentKey,
    AgentState,
    DatasetModality,
    ExportFormat,
    ExportJobStatus,
    LogLevel,
    Maturity,
    ModelProvider,
    ResearchDepth,
    ResearchDomain,
    ResearchStatus,
    RoadmapRisk,
    TechCategory,
)

# --------------------------------------------------------------------------- #
# Filters / model config
# --------------------------------------------------------------------------- #


class ResearchFilters(CamelModel):
    year_from: int
    year_to: int
    paper_limit: int
    min_citations: int
    include_preprints: bool
    include_datasets: bool
    include_code_only: bool
    sources: list[str]


class ModelConfig(CamelModel):
    provider: ModelProvider
    model: str
    temperature: float
    max_tokens: int


class SessionMetrics(CamelModel):
    papers_analyzed: int
    datasets_found: int
    web_sources: int
    tokens_used: int
    duration_seconds: int
    confidence: int


# --------------------------------------------------------------------------- #
# Agents
# --------------------------------------------------------------------------- #


class AgentLogEntry(CamelModel):
    id: str
    timestamp: str
    level: LogLevel
    message: str


class AgentStatus(CamelModel):
    key: AgentKey
    name: str
    role: str
    state: AgentState
    progress: int
    message: str
    items_found: int
    tokens_used: int
    started_at: Optional[str] = None
    completed_at: Optional[str] = None
    depends_on: list[AgentKey] = Field(default_factory=list)
    logs: list[AgentLogEntry] = Field(default_factory=list)


class AgentStreamEvent(CamelModel):
    session_id: str
    timestamp: str
    agents: list[AgentStatus]
    overall_progress: int
    status: ResearchStatus
    log: Optional[AgentLogEntry] = None


# --------------------------------------------------------------------------- #
# Papers / datasets / tech stack / roadmap
# --------------------------------------------------------------------------- #


class Paper(CamelModel):
    id: str
    title: str
    authors: list[str]
    year: int
    venue: str
    citations: int
    relevance: int
    abstract: str
    key_findings: list[str]
    methodologies: list[str]
    datasets_used: list[str]
    limitations: list[str]
    code_url: Optional[str] = None
    pdf_url: Optional[str] = None
    doi: Optional[str] = None
    open_access: bool
    tags: list[str]


class Dataset(CamelModel):
    id: str
    name: str
    provider: str
    description: str
    modality: DatasetModality
    samples: int
    size_label: str
    license: str
    formats: list[str]
    url: str
    download_url: Optional[str] = None
    compatibility: int
    last_updated: str
    used_in_papers: int


class TechStackRecommendation(CamelModel):
    id: str
    name: str
    category: TechCategory
    description: str
    reason: str
    compatibility: int
    maturity: Maturity
    language: str
    license: str
    stars: int
    docs_url: str
    alternatives: list[str]


class RoadmapTask(CamelModel):
    id: str
    title: str
    done: bool
    owner: str
    estimate_hours: int


class RoadmapPhase(CamelModel):
    id: str
    order: int
    title: str
    summary: str
    duration_label: str
    risk: RoadmapRisk
    tasks: list[RoadmapTask]
    deliverables: list[str]
    stack: list[str]
    depends_on: list[str]


# --------------------------------------------------------------------------- #
# Synopsis
# --------------------------------------------------------------------------- #


class Citation(CamelModel):
    id: str
    marker: str
    paper_id: Optional[str] = None
    title: str
    authors: str
    year: int
    url: Optional[str] = None


class SynopsisSection(CamelModel):
    id: str
    heading: str
    level: int
    markdown: str


class Synopsis(CamelModel):
    id: str
    title: str
    abstract: str
    sections: list[SynopsisSection]
    citations: list[Citation]
    word_count: int
    reading_minutes: int
    generated_at: str
    model: str


class ExportJob(CamelModel):
    id: str
    session_id: str
    format: ExportFormat
    status: ExportJobStatus
    url: Optional[str] = None
    created_at: str


# --------------------------------------------------------------------------- #
# Sessions
# --------------------------------------------------------------------------- #


class ResearchSession(CamelModel):
    id: str
    title: str
    objective: str
    domain: ResearchDomain
    status: ResearchStatus
    depth: ResearchDepth
    progress: int
    tags: list[str]
    starred: bool
    created_at: str
    updated_at: str
    completed_at: Optional[str] = None
    owner: str
    model: ModelConfig
    filters: ResearchFilters
    agents: list[AgentStatus]
    metrics: SessionMetrics


class ResearchSessionDetail(ResearchSession):
    synopsis: Optional[Synopsis] = None
    papers: list[Paper]
    datasets: list[Dataset]
    tech_stack: list[TechStackRecommendation]
    roadmap: list[RoadmapPhase]


class CreateResearchInput(CamelModel):
    title: str = Field(min_length=1, max_length=500)
    objective: str = Field(min_length=1)
    domain: ResearchDomain
    depth: ResearchDepth
    tags: list[str] = Field(default_factory=list)
    filters: ResearchFilters
    model: ModelConfig


class ExportRequest(CamelModel):
    format: ExportFormat
