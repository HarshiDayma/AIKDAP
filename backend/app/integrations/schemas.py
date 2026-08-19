"""Normalized shapes every integration converts its provider's response into.

Agents work against these, never against a provider's raw JSON/XML — that
isolation is what lets a source be swapped or added without touching agent
logic.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Optional


@dataclass
class RawPaper:
    title: str
    authors: list[str]
    year: Optional[int]
    abstract: str
    doi: Optional[str]
    citation_count: int
    url: Optional[str]
    pdf_url: Optional[str]
    publisher: Optional[str]
    venue: Optional[str]
    research_area: Optional[str]
    source: str
    open_access: bool = False
    external_id: Optional[str] = None  # provider-native id, used for de-duplication

    def dedupe_key(self) -> str:
        if self.doi:
            return f"doi:{self.doi.lower()}"
        title_key = "".join(ch for ch in self.title.lower() if ch.isalnum())
        return f"title:{title_key}:{self.year or 0}"


@dataclass
class RawDataset:
    name: str
    provider: str
    description: str
    url: str
    download_url: Optional[str]
    task_type: Optional[str]
    license: Optional[str]
    rows: Optional[int]
    columns: Optional[int]
    features: list[str] = field(default_factory=list)
    formats: list[str] = field(default_factory=list)
    popularity: int = 0  # downloads / votes / stars, provider-normalized
    modality: Optional[str] = None
    last_updated: Optional[str] = None

    def dedupe_key(self) -> str:
        return f"{self.provider}:{self.name.lower()}"


@dataclass
class RawWebResult:
    title: str
    url: str
    source_type: str  # "docs" | "github" | "blog" | "news" | "community" | "article"
    snippet: str
    published_at: Optional[str] = None
    score: int = 0
    source: str = ""

    def dedupe_key(self) -> str:
        return self.url


@dataclass
class RawRepo:
    name: str
    description: str
    url: str
    stars: int
    language: Optional[str]
    topics: list[str] = field(default_factory=list)
    license: Optional[str] = None
    forks: int = 0
    updated_at: Optional[str] = None
