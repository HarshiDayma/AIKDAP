"""Every string-union type from `frontend/src/types/index.ts`, reproduced
exactly as Python Literals. This file is the single source of truth for valid
enum values on the wire — nothing here should ever drift from the frontend
type file without both being updated together.
"""

from __future__ import annotations

from typing import Literal

ResearchStatus = Literal["queued", "in_progress", "completed", "failed", "archived"]
ResearchDepth = Literal["quick", "standard", "deep_dive"]
ResearchDomain = Literal[
    "machine_learning", "computer_vision", "nlp", "robotics", "systems",
    "security", "bioinformatics", "hci", "quantum", "other",
]
ModelProvider = Literal["openai", "gemini", "anthropic"]
AgentKey = Literal["orchestrator", "paper_search", "internet_research", "dataset", "tech_stack", "synthesis"]
AgentState = Literal["idle", "queued", "running", "completed", "failed"]
LogLevel = Literal["info", "success", "warn", "error"]
DatasetModality = Literal["text", "image", "video", "audio", "tabular", "graph", "multimodal"]
TechCategory = Literal["framework", "model", "vector_db", "serving", "orchestration", "monitoring", "data"]
Maturity = Literal["experimental", "emerging", "stable", "industry_standard"]
RoadmapRisk = Literal["low", "medium", "high"]
ExportFormat = Literal["pdf", "docx", "markdown", "json", "bibtex"]
ExportJobStatus = Literal["pending", "ready", "failed"]
ChatRole = Literal["user", "assistant"]
TrendDirection = Literal["up", "down", "flat"]
ServiceState = Literal["operational", "degraded", "down"]
ApiKeyProvider = Literal["openai", "gemini", "anthropic", "serpapi", "semantic_scholar"]
ConnectionState = Literal["connected", "not_configured", "error"]
VectorStoreKind = Literal["faiss", "qdrant"]
CitationStyle = Literal["apa", "ieee", "mla", "chicago"]
LibrarySort = Literal["recent", "oldest", "title", "papers"]
