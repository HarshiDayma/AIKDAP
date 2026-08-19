import { Activity, Cpu, Database, MemoryStick } from 'lucide-react';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { BarRow } from '@/components/charts/BarRow';
import { ColumnChart } from '@/components/charts/ColumnChart';
import { ServiceStateBadge } from '@/components/shared/StatusBadge';
import { Skeleton } from '@/components/ui/skeleton';
import { compactNumber, formatDuration } from '@/lib/utils';
import type { SystemHealth } from '@/types';

export function SystemHealthCard({
  health,
  loading,
}: {
  health?: SystemHealth;
  loading?: boolean;
}) {
  if (loading || !health) {
    return (
      <Card className="p-5">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="mt-4 h-40 w-full" />
      </Card>
    );
  }

  const degraded = health.services.filter((service) => service.state !== 'operational').length;

  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <div>
          <CardTitle>System & agent health</CardTitle>
          <p className="mt-1 text-xs text-fg-muted">
            {degraded === 0
              ? 'All services operational'
              : `${degraded} service${degraded === 1 ? '' : 's'} needing attention`}
          </p>
        </div>
        <Activity className="h-4 w-4 text-fg-muted" aria-hidden />
      </CardHeader>

      <div className="space-y-6 px-5 pb-5">
        {/* Resource meters — fill carries severity, track is a lighter step. */}
        <div className="grid grid-cols-3 gap-4">
          <Meter
            icon={<Cpu className="h-3.5 w-3.5" aria-hidden />}
            label="CPU"
            value={health.cpuPct}
            display={`${health.cpuPct}%`}
          />
          <Meter
            icon={<MemoryStick className="h-3.5 w-3.5" aria-hidden />}
            label="Memory"
            value={health.memoryPct}
            display={`${health.memoryPct}%`}
          />
          <Meter
            icon={<Database className="h-3.5 w-3.5" aria-hidden />}
            label="Vectors"
            value={68}
            display={compactNumber(health.vectorIndexSize)}
          />
        </div>

        {/* Throughput */}
        <div>
          <div className="mb-2 flex items-baseline justify-between">
            <h4 className="text-[13px] font-medium text-fg">Completed runs today</h4>
            <span className="tabular text-xs text-fg-muted">
              {health.throughput.reduce((sum, point) => sum + point.runs, 0)} total
            </span>
          </div>
          <ColumnChart
            data={health.throughput.map((point) => ({ label: point.hour, value: point.runs }))}
            color="var(--series-2)"
            height={148}
            valueSuffix=" runs"
            ariaLabel="Completed research runs per hour over the last 24 hours"
          />
        </div>

        {/* Agent reliability */}
        <div>
          <h4 className="mb-3 text-[13px] font-medium text-fg">Agent success rate (24h)</h4>
          <div className="space-y-3.5">
            {health.agents.map((agent, index) => (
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
                meta={`${agent.runsToday} runs · avg ${formatDuration(agent.avgRuntimeSeconds)} · queue ${agent.queueDepth}`}
                delay={index * 0.06}
              />
            ))}
          </div>
        </div>

        {/* Services */}
        <div>
          <h4 className="mb-3 text-[13px] font-medium text-fg">Platform services</h4>
          <ul className="divide-y divide-[var(--border)] overflow-hidden rounded-xl border border-line">
            {health.services.map((service) => (
              <li
                key={service.id}
                className="flex items-center justify-between gap-3 bg-surface-2/40 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-[13px] text-fg">{service.name}</p>
                  <p className="tabular text-[11px] text-fg-muted">
                    {service.state === 'down' ? '—' : `${service.latencyMs} ms`} ·{' '}
                    {service.uptimePct.toFixed(2)}% uptime
                  </p>
                </div>
                <ServiceStateBadge state={service.state} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Card>
  );
}

function Meter({
  icon,
  label,
  value,
  display,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  display: string;
}) {
  return (
    <div className="rounded-xl border border-line bg-surface-2/40 p-3">
      <div className="mb-2 flex items-center gap-1.5 text-fg-muted">
        {icon}
        <span className="text-[11px] font-medium uppercase tracking-wider">{label}</span>
      </div>
      <p className="tabular mb-2 text-[15px] font-semibold text-fg">{display}</p>
      <Progress value={value} tone={value > 85 ? 'danger' : value > 70 ? 'warning' : 'brand'} />
    </div>
  );
}
