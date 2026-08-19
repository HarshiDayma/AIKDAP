import { useMemo } from 'react';
import { BarChart3, Coins, Layers, Timer } from 'lucide-react';
import { PageContainer, PageHeader } from '@/components/layout/PageHeader';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ColumnChart } from '@/components/charts/ColumnChart';
import { BarRow } from '@/components/charts/BarRow';
import { Sparkline } from '@/components/charts/Sparkline';
import { useDashboard, useSessions } from '@/hooks/useResearch';
import { DEPTH_LABELS, DOMAIN_LABELS, PROVIDER_LABELS } from '@/lib/constants';
import { compactNumber, formatDuration, formatNumber } from '@/lib/utils';
import type { ResearchDepth, ResearchDomain, ModelProvider } from '@/types';

export default function Analytics() {
  const { data: dashboard, isLoading } = useDashboard();
  const { data: sessions } = useSessions({});

  const items = useMemo(() => sessions?.items ?? [], [sessions]);

  const byDomain = useMemo(() => {
    const counts = new Map<ResearchDomain, number>();
    items.forEach((session) =>
      counts.set(session.domain, (counts.get(session.domain) ?? 0) + 1),
    );
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [items]);

  const byDepth = useMemo(() => {
    const counts = new Map<ResearchDepth, number>();
    items.forEach((session) => counts.set(session.depth, (counts.get(session.depth) ?? 0) + 1));
    return [...counts.entries()];
  }, [items]);

  const byProvider = useMemo(() => {
    const counts = new Map<ModelProvider, number>();
    items.forEach((session) =>
      counts.set(session.model.provider, (counts.get(session.model.provider) ?? 0) + 1),
    );
    return [...counts.entries()];
  }, [items]);

  const totals = useMemo(() => {
    const tokens = items.reduce((sum, session) => sum + session.metrics.tokensUsed, 0);
    const papers = items.reduce((sum, session) => sum + session.metrics.papersAnalyzed, 0);
    const runtime = items.reduce((sum, session) => sum + session.metrics.durationSeconds, 0);
    const completed = items.filter((session) => session.status === 'completed').length;
    return {
      tokens,
      papers,
      avgRuntime: items.length ? runtime / items.length : 0,
      successRate: items.length ? (completed / items.length) * 100 : 0,
    };
  }, [items]);

  if (isLoading || !dashboard) {
    return (
      <PageContainer>
        <Skeleton className="h-8 w-64" />
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      </PageContainer>
    );
  }

  const maxDomain = Math.max(...byDomain.map(([, count]) => count), 1);

  return (
    <PageContainer>
      <PageHeader
        title="Analytics"
        description="Throughput, cost and agent reliability across the workspace."
        actions={<Badge variant="outline">Last 30 days</Badge>}
      />

      {/* Summary tiles */}
      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryTile
          icon={<Layers className="h-4 w-4" />}
          label="Papers analysed"
          value={formatNumber(totals.papers)}
          hint={`${items.length} runs`}
          spark={dashboard.kpis[1]?.spark ?? []}
          color="var(--series-2)"
        />
        <SummaryTile
          icon={<Coins className="h-4 w-4" />}
          label="Tokens consumed"
          value={compactNumber(totals.tokens)}
          hint={`${compactNumber(dashboard.credits.used)} credits used`}
        />
        <SummaryTile
          icon={<Timer className="h-4 w-4" />}
          label="Average runtime"
          value={formatDuration(totals.avgRuntime)}
          hint="Per completed run"
        />
        <SummaryTile
          icon={<BarChart3 className="h-4 w-4" />}
          label="Run success rate"
          value={`${totals.successRate.toFixed(1)}%`}
          hint={`${items.filter((item) => item.status === 'failed').length} failed`}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Throughput */}
        <Card className="p-5">
          <CardHeader className="p-0 pb-4">
            <div>
              <CardTitle>Runs completed per hour</CardTitle>
              <p className="mt-1 text-xs text-fg-muted">Rolling 24-hour window</p>
            </div>
          </CardHeader>
          <ColumnChart
            data={dashboard.health.throughput.map((point) => ({
              label: point.hour,
              value: point.runs,
            }))}
            color="var(--series-2)"
            height={200}
            valueSuffix=" runs"
            ariaLabel="Research runs completed per hour over the last 24 hours"
          />
        </Card>

        {/* Domain distribution */}
        <Card className="p-5">
          <CardHeader className="p-0 pb-4">
            <div>
              <CardTitle>Research by domain</CardTitle>
              <p className="mt-1 text-xs text-fg-muted">Where the workspace spends its runs</p>
            </div>
          </CardHeader>
          <div className="space-y-3.5">
            {byDomain.map(([domain, count], index) => (
              <BarRow
                key={domain}
                label={DOMAIN_LABELS[domain]}
                value={count}
                max={maxDomain}
                valueLabel={String(count)}
                color="var(--series-2)"
                delay={index * 0.05}
              />
            ))}
          </div>
        </Card>

        {/* Agent reliability */}
        <Card className="p-5">
          <CardHeader className="p-0 pb-4">
            <div>
              <CardTitle>Agent reliability</CardTitle>
              <p className="mt-1 text-xs text-fg-muted">Success rate and queue pressure</p>
            </div>
          </CardHeader>
          <div className="space-y-3.5">
            {dashboard.health.agents.map((agent, index) => (
              <BarRow
                key={agent.key}
                label={agent.name}
                value={agent.successRate}
                valueLabel={`${agent.successRate.toFixed(1)}%`}
                color={
                  agent.successRate >= 95
                    ? 'var(--series-1)'
                    : agent.successRate >= 90
                      ? 'var(--series-3)'
                      : 'var(--series-5)'
                }
                meta={`${agent.runsToday} runs today · avg ${formatDuration(agent.avgRuntimeSeconds)} · ${agent.queueDepth} queued`}
                delay={index * 0.05}
              />
            ))}
          </div>
        </Card>

        {/* Mix */}
        <Card className="p-5">
          <CardHeader className="p-0 pb-4">
            <div>
              <CardTitle>Run configuration mix</CardTitle>
              <p className="mt-1 text-xs text-fg-muted">Depth and model provider split</p>
            </div>
          </CardHeader>

          <h4 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
            Depth
          </h4>
          <div className="space-y-3.5">
            {byDepth.map(([depth, count], index) => (
              <BarRow
                key={depth}
                label={DEPTH_LABELS[depth]}
                value={count}
                max={items.length || 1}
                valueLabel={`${count} runs`}
                color="var(--series-4)"
                delay={index * 0.05}
              />
            ))}
          </div>

          <h4 className="mb-3 mt-6 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
            Provider
          </h4>
          <div className="space-y-3.5">
            {byProvider.map(([provider, count], index) => (
              <BarRow
                key={provider}
                label={PROVIDER_LABELS[provider]}
                value={count}
                max={items.length || 1}
                valueLabel={`${count} runs`}
                color="var(--series-1)"
                delay={index * 0.05}
              />
            ))}
          </div>
        </Card>
      </div>
    </PageContainer>
  );
}

/** `spark` is optional — a tile only plots a trend when the series is the metric itself. */
function SummaryTile({
  icon,
  label,
  value,
  hint,
  spark,
  color = 'var(--series-2)',
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint: string;
  spark?: number[];
  color?: string;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[13px] text-fg-secondary">{label}</p>
          <p className="mt-2 text-[26px] font-semibold leading-none tracking-tight text-fg">
            {value}
          </p>
          <p className="mt-1.5 truncate text-[11px] text-fg-muted">{hint}</p>
        </div>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
          {icon}
        </span>
      </div>
      {spark?.length ? (
        <Sparkline data={spark} color={color} height={36} className="mt-3" ariaLabel={`${label} trend`} />
      ) : null}
    </Card>
  );
}
