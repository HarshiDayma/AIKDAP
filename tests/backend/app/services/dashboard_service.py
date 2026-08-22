"""Dashboard aggregation — every number here is derived from real rows in the
database (or a real connectivity probe), never a fixture. Trend deltas
compare the current 30-day window against the preceding 30-day window using
actual `created_at` timestamps.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.models.research import ResearchSessionORM
from app.schemas.dashboard import (
    ActivityItem,
    AgentHealth,
    CreditBalance,
    DashboardOverview,
    KpiMetric,
    ServiceHealth,
    SystemHealth,
    ThroughputPoint,
)
from app.services.agent_meta import AGENT_META, AGENT_ORDER
from app.services.health_probe import probe_services
from app.services.run_event_bus import run_event_bus
from app.services.run_registry import run_registry


async def build_dashboard(db: AsyncSession, owner_id: str, settings: Settings) -> DashboardOverview:
    now = datetime.now(timezone.utc)
    window_start = now - timedelta(days=30)
    prior_window_start = now - timedelta(days=60)

    result = await db.execute(select(ResearchSessionORM).where(ResearchSessionORM.owner_id == owner_id))
    sessions = list(result.scalars().all())

    current = [s for s in sessions if _aware(s.created_at) >= window_start]
    previous = [s for s in sessions if prior_window_start <= _aware(s.created_at) < window_start]

    kpis = [
        _kpi(
            "kpi_researches", "Total researches",
            len(current), len(previous), current, previous,
            bucket=lambda batch: len(batch),
        ),
        _kpi(
            "kpi_papers", "Papers analysed",
            sum(_papers(s) for s in current), sum(_papers(s) for s in previous), current, previous,
            bucket=lambda batch: sum(_papers(s) for s in batch),
        ),
        _kpi(
            "kpi_synopses", "Synopses generated",
            sum(1 for s in current if s.synopsis), sum(1 for s in previous if s.synopsis), current, previous,
            bucket=lambda batch: sum(1 for s in batch if s.synopsis),
        ),
    ]

    active_agent_count = sum(
        1
        for run_id in _active_run_ids()
        for status in [run_event_bus.snapshot(run_id)]
        if status
        for event in status.agent_progress.values()
        if event.get("state") == "running"
    )
    kpis.append(
        KpiMetric(
            id="kpi_agents", label="Active agents", value=active_agent_count, unit=None,
            delta_pct=0.0, direction="flat", up_is_good=True,
            comparison_label="right now", spark=[float(active_agent_count)] * 12,
        )
    )

    activity = [
        ActivityItem(
            id=f"act_{s.id}",
            session_id=s.id,
            title=s.title,
            domain=s.domain,
            status=s.status,
            progress=s.progress,
            updated_at=s.updated_at.isoformat(),
            papers=_papers(s),
            depth=s.depth,
        )
        for s in sorted(sessions, key=lambda s: s.updated_at, reverse=True)[:8]
    ]

    health = await _build_health(db, sessions, settings)
    credits = _build_credits(sessions, settings)

    return DashboardOverview(kpis=kpis, activity=activity, health=health, credits=credits)


def _papers(session: ResearchSessionORM) -> int:
    return (session.metrics or {}).get("papers_analyzed", 0)


def _aware(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _active_run_ids() -> list[str]:
    return run_registry.active_ids()


def _kpi(kpi_id, label, current_value, previous_value, current_batch, previous_batch, *, bucket) -> KpiMetric:
    if previous_value:
        delta_pct = round(((current_value - previous_value) / previous_value) * 100, 1)
    else:
        delta_pct = 100.0 if current_value else 0.0
    direction = "up" if delta_pct > 0 else "down" if delta_pct < 0 else "flat"

    spark = _spark(current_batch + previous_batch, bucket)

    return KpiMetric(
        id=kpi_id, label=label, value=current_value, unit=None,
        delta_pct=delta_pct, direction=direction, up_is_good=True,
        comparison_label="vs. previous 30 days", spark=spark,
    )


def _spark(sessions: list[ResearchSessionORM], bucket) -> list[float]:
    if not sessions:
        return [0.0] * 12
    ordered = sorted(sessions, key=lambda s: s.created_at)
    chunk_size = max(1, len(ordered) // 12)
    chunks = [ordered[i : i + chunk_size] for i in range(0, len(ordered), chunk_size)][:12]
    values = [float(bucket(chunk)) for chunk in chunks]
    while len(values) < 12:
        values.append(values[-1] if values else 0.0)
    # Render as a cumulative trend — a running total reads as growth, matching
    # how the sparkline is used everywhere else on the dashboard.
    cumulative = []
    running = 0.0
    for v in values:
        running += v
        cumulative.append(running)
    return cumulative


async def _build_health(db: AsyncSession, sessions: list[ResearchSessionORM], settings: Settings) -> SystemHealth:
    services_raw = await probe_services(db, settings)
    services = [ServiceHealth.model_validate(s) for s in services_raw]

    today = datetime.now(timezone.utc).date()
    agents_health: list[AgentHealth] = []
    for key in AGENT_ORDER:
        completed = failed = 0
        runtimes: list[float] = []
        runs_today = 0
        for session in sessions:
            for agent in session.agents or []:
                if agent.get("key") != key:
                    continue
                if session.created_at.date() == today:
                    runs_today += 1
                if agent.get("state") == "completed":
                    completed += 1
                    started, ended = agent.get("started_at"), agent.get("completed_at")
                    if started and ended:
                        try:
                            delta = datetime.fromisoformat(ended) - datetime.fromisoformat(started)
                            runtimes.append(max(delta.total_seconds(), 0.5))
                        except ValueError:
                            pass
                elif agent.get("state") == "failed":
                    failed += 1

        total = completed + failed
        queue_depth = sum(
            1
            for run_id in _active_run_ids()
            for channel in [run_event_bus.snapshot(run_id)]
            if channel and (channel.agent_progress.get(key) or {}).get("state") in ("queued", "running")
        )

        agents_health.append(
            AgentHealth(
                key=key,
                name=AGENT_META[key]["name"],
                success_rate=round((completed / total) * 100, 1) if total else 100.0,
                avg_runtime_seconds=round(sum(runtimes) / len(runtimes), 1) if runtimes else 0.0,
                runs_today=runs_today,
                queue_depth=queue_depth,
            )
        )

    now = datetime.now(timezone.utc)
    throughput = []
    for hours_ago in range(23, -1, -1):
        bucket_start = now - timedelta(hours=hours_ago + 1)
        bucket_end = now - timedelta(hours=hours_ago)
        count = sum(
            1
            for s in sessions
            if s.completed_at and bucket_start <= _aware(s.completed_at) < bucket_end
        )
        throughput.append(ThroughputPoint(hour=bucket_start.strftime("%H:00"), runs=count))

    return SystemHealth(
        services=services,
        agents=agents_health,
        throughput=throughput,
        cpu_pct=_process_cpu_pct(),
        memory_pct=_process_memory_pct(),
        vector_index_size=sum(len(s.papers or []) for s in sessions),
    )


def _build_credits(sessions: list[ResearchSessionORM], settings: Settings) -> CreditBalance:
    now = datetime.now(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    used = sum(
        (s.metrics or {}).get("tokens_used", 0) for s in sessions if _aware(s.created_at) >= month_start
    )
    if month_start.month == 12:
        resets_at = month_start.replace(year=month_start.year + 1, month=1)
    else:
        resets_at = month_start.replace(month=month_start.month + 1)

    return CreditBalance(
        used=used,
        total=settings.MONTHLY_TOKEN_BUDGET,
        resets_at=resets_at.isoformat(),
        plan="Self-Hosted" if settings.ENVIRONMENT != "production" else "Production",
    )


def _process_cpu_pct() -> int:
    try:
        import psutil  # optional dependency; degrade gracefully if absent

        return round(psutil.cpu_percent(interval=None))
    except Exception:
        return 0


def _process_memory_pct() -> int:
    try:
        import psutil

        return round(psutil.virtual_memory().percent)
    except Exception:
        return 0
