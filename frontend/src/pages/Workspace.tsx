import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Boxes,
  FileText,
  Gauge,
  MessageSquare,
  Route,
  Star,
  Table2,
} from 'lucide-react';
import { PageContainer, PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabPanel } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Skeleton, SkeletonText } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { SynopsisTab } from '@/components/research/SynopsisTab';
import { PaperMatrix } from '@/components/research/PaperMatrix';
import { TechStackTab } from '@/components/research/TechStackTab';
import { RoadmapTab } from '@/components/research/RoadmapTab';
import { RagChat } from '@/components/research/RagChat';
import { ExportBar } from '@/components/research/ExportBar';
import { AgentGraph } from '@/components/research/AgentGraph';
import { AgentConsole } from '@/components/research/AgentConsole';
import { useSession, useToggleStar } from '@/hooks/useResearch';
import { useAgentStream } from '@/hooks/useAgentStream';
import { DEPTH_LABELS, DOMAIN_LABELS, PROVIDER_LABELS } from '@/lib/constants';
import { cn, compactNumber, formatDuration, formatRelativeTime } from '@/lib/utils';

type TabKey = 'summary' | 'papers' | 'stack' | 'roadmap';

export default function Workspace() {
  const { id } = useParams<{ id: string }>();
  const { data: session, isLoading } = useSession(id);
  const toggleStar = useToggleStar();
  const [tab, setTab] = useState<TabKey>('summary');
  const [chatOpen, setChatOpen] = useState(true);

  const live = session?.status === 'in_progress';
  const stream = useAgentStream(live ? id : undefined, Boolean(live));

  if (isLoading || !session) {
    return (
      <PageContainer>
        <Skeleton className="h-8 w-96" />
        <Skeleton className="mt-3 h-4 w-full max-w-2xl" />
        <div className="mt-6 grid gap-4 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-20" />
          ))}
        </div>
        <Card className="mt-5 p-6">
          <SkeletonText lines={8} />
        </Card>
      </PageContainer>
    );
  }

  const agents = live && stream.agents.length ? stream.agents : session.agents;
  const progress = live ? stream.overallProgress || session.progress : session.progress;

  const tabs = [
    { value: 'summary' as const, label: 'Synopsis', icon: <FileText className="h-3.5 w-3.5" /> },
    {
      value: 'papers' as const,
      label: 'Paper matrix',
      icon: <Table2 className="h-3.5 w-3.5" />,
      count: session.papers.length,
    },
    {
      value: 'stack' as const,
      label: 'Stack & datasets',
      icon: <Boxes className="h-3.5 w-3.5" />,
      count: session.techStack.length + session.datasets.length,
    },
    {
      value: 'roadmap' as const,
      label: 'Roadmap',
      icon: <Route className="h-3.5 w-3.5" />,
      count: session.roadmap.length,
    },
  ];

  return (
    <div className="flex">
      <PageContainer className="min-w-0 flex-1">
        <Link
          to="/library"
          className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-fg-muted transition-colors hover:text-fg"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          Back to library
        </Link>

        <PageHeader
          eyebrow={
            <>
              <StatusBadge status={session.status} size="md" />
              <Badge variant="outline">{DOMAIN_LABELS[session.domain]}</Badge>
              <Badge variant="outline" icon={<Gauge className="h-3 w-3" />}>
                {DEPTH_LABELS[session.depth]}
              </Badge>
              <span className="text-xs text-fg-muted">
                updated {formatRelativeTime(session.updatedAt)}
              </span>
            </>
          }
          title={session.title}
          description={session.objective}
          actions={
            <>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => toggleStar.mutate(session.id)}
                aria-label={session.starred ? 'Remove from favourites' : 'Add to favourites'}
              >
                <Star
                  className={cn(
                    'h-4.5 w-4.5',
                    session.starred ? 'fill-warning text-warning' : 'text-fg-muted',
                  )}
                />
              </Button>
              <Button
                variant={chatOpen ? 'subtle' : 'secondary'}
                onClick={() => setChatOpen((current) => !current)}
                className="hidden xl:inline-flex"
              >
                <MessageSquare className="h-4 w-4" aria-hidden />
                Assistant
              </Button>
              <ExportBar session={session} />
            </>
          }
        >
          {session.tags.length ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {session.tags.map((tag) => (
                <Badge key={tag} variant="neutral">
                  #{tag}
                </Badge>
              ))}
            </div>
          ) : null}
        </PageHeader>

        {/* Metrics strip */}
        <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Metric label="Papers analysed" value={String(session.metrics.papersAnalyzed)} />
          <Metric label="Datasets found" value={String(session.metrics.datasetsFound)} />
          <Metric label="Web sources" value={String(session.metrics.webSources)} />
          <Metric label="Tokens used" value={compactNumber(session.metrics.tokensUsed)} />
          <Metric
            label="Runtime"
            value={formatDuration(session.metrics.durationSeconds)}
            hint={`${PROVIDER_LABELS[session.model.provider]} · ${session.model.model}`}
          />
        </div>

        {/* Live execution */}
        {live ? (
          <Card className="mb-5 p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Badge variant="info" dot>
                  Agents executing
                </Badge>
                <span className="text-xs text-fg-muted">
                  {agents.filter((agent) => agent.state === 'completed').length} of {agents.length}{' '}
                  finished
                </span>
              </div>
              <span className="tabular text-sm font-medium text-fg">{progress}%</span>
            </div>
            <Progress value={progress} size="md" />
            <AgentGraph agents={agents} className="mt-6" />
            {stream.logs.length ? (
              <AgentConsole logs={stream.logs} height={160} className="mt-5" />
            ) : null}
          </Card>
        ) : null}

        {session.status === 'failed' ? (
          <Card className="mb-5 border-[color-mix(in_oklab,var(--critical)_35%,transparent)] p-5">
            <h2 className="text-[15px] font-semibold text-critical">Run failed</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-fg-secondary">
              {session.agents.find((agent) => agent.state === 'failed')?.message ??
                'An agent failed during execution.'}
            </p>
            <div className="mt-4">
              <AgentGraph agents={session.agents} />
            </div>
          </Card>
        ) : null}

        {/* Tabs */}
        <Tabs
          items={tabs}
          value={tab}
          onChange={setTab}
          ariaLabel="Research workspace sections"
          className="mb-5"
        />

        <TabPanel value="summary" active={tab === 'summary'}>
          <SynopsisTab session={session} />
        </TabPanel>
        <TabPanel value="papers" active={tab === 'papers'}>
          <PaperMatrix papers={session.papers} />
        </TabPanel>
        <TabPanel value="stack" active={tab === 'stack'}>
          <TechStackTab techStack={session.techStack} datasets={session.datasets} />
        </TabPanel>
        <TabPanel value="roadmap" active={tab === 'roadmap'}>
          {session.roadmap.length ? (
            <RoadmapTab phases={session.roadmap} />
          ) : (
            <EmptyState
              icon={<Route className="h-5 w-5" />}
              title="No roadmap for this run"
              description="Roadmaps are generated for standard and deep-dive runs once synthesis completes."
            />
          )}
        </TabPanel>
      </PageContainer>

      <RagChat
        sessionId={session.id}
        open={chatOpen && session.papers.length > 0}
        onClose={() => setChatOpen(false)}
        paperCount={session.papers.length}
      />
    </div>
  );
}

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="p-3.5">
      <p className="text-[11px] uppercase tracking-wider text-fg-muted">{label}</p>
      <p className="tabular mt-1 text-lg font-semibold text-fg">{value}</p>
      {hint ? <p className="mt-0.5 truncate text-[11px] text-fg-muted">{hint}</p> : null}
    </Card>
  );
}
