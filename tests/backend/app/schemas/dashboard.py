from __future__ import annotations

from app.schemas.base import CamelModel
from app.schemas.enums import (
    AgentKey,
    ResearchDepth,
    ResearchDomain,
    ResearchStatus,
    ServiceState,
    TrendDirection,
)


class KpiMetric(CamelModel):
    id: str
    label: str
    value: float
    unit: str | None = None
    delta_pct: float
    direction: TrendDirection
    up_is_good: bool
    comparison_label: str
    spark: list[float]


class ActivityItem(CamelModel):
    id: str
    session_id: str
    title: str
    domain: ResearchDomain
    status: ResearchStatus
    progress: int
    updated_at: str
    papers: int
    depth: ResearchDepth


class ServiceHealth(CamelModel):
    id: str
    name: str
    state: ServiceState
    latency_ms: int
    uptime_pct: float


class AgentHealth(CamelModel):
    key: AgentKey
    name: str
    success_rate: float
    avg_runtime_seconds: float
    runs_today: int
    queue_depth: int


class ThroughputPoint(CamelModel):
    hour: str
    runs: int


class SystemHealth(CamelModel):
    services: list[ServiceHealth]
    agents: list[AgentHealth]
    throughput: list[ThroughputPoint]
    cpu_pct: int
    memory_pct: int
    vector_index_size: int


class CreditBalance(CamelModel):
    used: int
    total: int
    resets_at: str
    plan: str


class DashboardOverview(CamelModel):
    kpis: list[KpiMetric]
    activity: list[ActivityItem]
    health: SystemHealth
    credits: CreditBalance
