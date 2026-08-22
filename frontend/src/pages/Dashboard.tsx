import { Link } from 'react-router-dom';
import { Activity, BookOpen, Bot, FileStack, Sparkles } from 'lucide-react';
import { PageContainer, PageHeader } from '@/components/layout/PageHeader';
import { KpiCard } from '@/components/dashboard/KpiCard';
import { QuickStart } from '@/components/dashboard/QuickStart';
import { RecentActivity } from '@/components/dashboard/RecentActivity';
import { SystemHealthCard } from '@/components/dashboard/SystemHealthCard';
import { SkeletonCard } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { useDashboard, useSettings } from '@/hooks/useResearch';
import { AGENT_META } from '@/lib/constants';
import { formatRelativeTime } from '@/lib/utils';

const KPI_ICONS = [
  <BookOpen key="a" className="h-4 w-4" />,
  <FileStack key="b" className="h-4 w-4" />,
  <Sparkles key="c" className="h-4 w-4" />,
  <Bot key="d" className="h-4 w-4" />,
];

const PARALLEL_AGENTS = ['paper_search', 'internet_research', 'dataset', 'tech_stack'] as const;

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function Dashboard() {
  const { data, isLoading } = useDashboard();
  const { data: settings } = useSettings();

  const firstName = settings?.profile.name.split(' ').slice(-1)[0] ?? 'there';
  const running = data?.activity.filter((item) => item.status === 'in_progress') ?? [];

  return (
    <PageContainer>
      <PageHeader
        eyebrow={
          <Badge variant="brand" icon={<Sparkles className="h-3 w-3" />}>
            {new Date().toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
          </Badge>
        }
        title={`${greeting()}, ${firstName}`}
        description="Here's what your research agents have been doing across the workspace."
      />

      <div className="space-y-5">
        <QuickStart />

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {isLoading || !data
            ? Array.from({ length: 4 }).map((_, index) => <SkeletonCard key={index} />)
            : data.kpis.map((metric, index) => (
                <KpiCard
                  key={metric.id}
                  metric={metric}
                  index={index}
                  icon={KPI_ICONS[index % KPI_ICONS.length]}
                />
              ))}
        </div>

        {running.length > 0 ? (
          <Card className="p-4">
            <div className="mb-3 flex items-center gap-2">
              <Activity className="h-4 w-4 text-accent" aria-hidden />
              <h2 className="text-[13px] font-semibold uppercase tracking-wider text-fg-secondary">
                Running now
              </h2>
              <Badge variant="info" dot>
                {running.length} active
              </Badge>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {running.map((item) => (
                <Link
                  key={item.id}
                  to={`/research/${item.sessionId}`}
                  className="rounded-xl border border-line bg-surface-2/50 p-3.5 transition-colors hover:border-line-strong hover:bg-surface-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="truncate text-[13.5px] font-medium text-fg">{item.title}</p>
                    <span className="tabular shrink-0 text-xs text-fg-secondary">
                      {item.progress}%
                    </span>
                  </div>
                  <Progress value={item.progress} className="mt-2.5" />
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    {PARALLEL_AGENTS.map((key) => (
                      <span
                        key={key}
                        className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] text-fg-secondary"
                      >
                        <span aria-hidden>{AGENT_META[key].emoji}</span>
                        {AGENT_META[key].name.replace(' Agent', '')}
                      </span>
                    ))}
                    <span className="ml-auto text-[11px] text-fg-muted">
                      updated {formatRelativeTime(item.updatedAt)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </Card>
        ) : null}

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <RecentActivity items={data?.activity ?? []} loading={isLoading} />
          <SystemHealthCard health={data?.health} loading={isLoading} />
        </div>
      </div>
    </PageContainer>
  );
}
