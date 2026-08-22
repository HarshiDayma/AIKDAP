import { useState } from 'react';
import { AlertTriangle, Ban, Sparkles, WifiOff, X } from 'lucide-react';
import { PageContainer, PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { SkeletonCard } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { AgentGraph } from '@/components/research/AgentGraph';
import { AgentConsole } from '@/components/research/AgentConsole';
import { AgentPipelineSection } from '@/components/research-agent/AgentPipelineSection';
import { ResearchAgentForm } from '@/components/research-agent/ResearchAgentForm';
import { ResearchAgentResults } from '@/components/research-agent/ResearchAgentResults';
import { RunHistoryStrip } from '@/components/research-agent/RunHistoryStrip';
import { useApiStatus } from '@/hooks/useApiStatus';
import { useAgentStream } from '@/hooks/useAgentStream';
import { useAgentPipeline, useCreateSession, useSession, useSessions } from '@/hooks/useResearch';
import researchApi from '@/services/research';
import { useToast } from '@/context/toast';
import type { CreateResearchInput } from '@/types';

export default function Agents() {
  const { data: health } = useApiStatus();
  const { data: pipeline, isLoading: pipelineLoading, isError: pipelineError } = useAgentPipeline();
  const { data: recentSessions } = useSessions({ sort: 'recent' });
  const createSession = useCreateSession();
  const { toast } = useToast();

  const [activeId, setActiveId] = useState<string | null>(null);
  const { data: activeSession, isLoading: sessionLoading } = useSession(activeId ?? undefined);
  const live = activeSession?.status === 'in_progress';
  const stream = useAgentStream(live ? (activeId ?? undefined) : undefined, live);

  const isOffline = health?.state === 'offline';
  const agents = live && stream.agents.length ? stream.agents : activeSession?.agents;
  const overallProgress = live ? stream.overallProgress || activeSession?.progress || 0 : activeSession?.progress ?? 0;

  const handleSubmit = async (input: CreateResearchInput) => {
    try {
      const session = await createSession.mutateAsync(input);
      setActiveId(session.id);
      toast({
        title: 'Research agent run started',
        description: `${session.title} — the orchestrator is planning the pipeline now.`,
        variant: 'success',
      });
    } catch {
      // surfaced via createSession.error below
    }
  };

  const handleCancel = async () => {
    if (!activeId) return;
    try {
      await researchApi.cancelRun(activeId);
      toast({ title: 'Run cancelled', variant: 'warning' });
    } catch {
      toast({ title: 'Could not cancel the run', variant: 'error' });
    }
  };

  return (
    <PageContainer>
      <PageHeader
        eyebrow={
          <Badge variant="brand" icon={<Sparkles className="h-3 w-3" />}>
            Multi-agent pipeline
          </Badge>
        }
        title="Research Agent"
        description="Submit a research task and watch the real LangGraph pipeline execute — every agent below is a live backend module, not a simulation."
        actions={
          activeId ? (
            <Button variant="secondary" onClick={() => setActiveId(null)}>
              <X className="h-4 w-4" aria-hidden />
              New run
            </Button>
          ) : undefined
        }
      />

      {isOffline ? (
        <Card className="mb-5 flex items-center gap-3 border-[color-mix(in_oklab,var(--critical)_35%,transparent)] p-4">
          <WifiOff className="h-5 w-5 shrink-0 text-critical" aria-hidden />
          <div>
            <p className="text-[13.5px] font-semibold text-fg">Research Agent backend is unavailable</p>
            <p className="mt-0.5 text-[12.5px] text-fg-secondary">
              The API at your configured backend URL isn't responding. You can still browse agent
              capabilities below; submitting a run will retry the connection.
            </p>
          </div>
        </Card>
      ) : null}

      {!activeId ? (
        <div className="space-y-6">
          {recentSessions?.items.length ? (
            <RunHistoryStrip
              sessions={recentSessions.items}
              activeId={activeId}
              onSelect={setActiveId}
            />
          ) : null}

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
            <ResearchAgentForm
              onSubmit={handleSubmit}
              submitting={createSession.isPending}
              submitError={
                createSession.isError
                  ? 'The backend rejected the request. Check the Research Agent backend status and try again.'
                  : null
              }
            />

            <div>
              <h2 className="mb-3 text-[13px] font-semibold uppercase tracking-wider text-fg-secondary">
                Pipeline that will run
              </h2>
              {pipelineLoading ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <SkeletonCard key={index} />
                  ))}
                </div>
              ) : pipelineError || !pipeline ? (
                <EmptyState
                  icon={<AlertTriangle className="h-5 w-5" />}
                  title="Could not load agent capabilities"
                  description="The backend's /api/agents endpoint didn't respond. This doesn't block starting a run."
                />
              ) : (
                <AgentPipelineSection capabilities={pipeline.agents} />
              )}
            </div>
          </div>
        </div>
      ) : sessionLoading || !activeSession ? (
        <Card className="p-6">
          <SkeletonCard />
        </Card>
      ) : (
        <div className="space-y-5">
          {recentSessions?.items.length ? (
            <RunHistoryStrip
              sessions={recentSessions.items}
              activeId={activeId}
              onSelect={setActiveId}
            />
          ) : null}

          <Card className="p-5">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="mb-1.5 flex flex-wrap items-center gap-2">
                  <StatusBadge status={activeSession.status} size="md" />
                  {live ? <Badge variant="info" dot>Executing</Badge> : null}
                </div>
                <h2 className="truncate text-[16px] font-semibold text-fg">{activeSession.title}</h2>
                <p className="mt-1 line-clamp-2 text-[13px] text-fg-secondary">{activeSession.objective}</p>
              </div>
              {live ? (
                <Button variant="secondary" onClick={handleCancel}>
                  <Ban className="h-4 w-4" aria-hidden />
                  Cancel run
                </Button>
              ) : null}
            </div>

            <div className="flex items-center gap-3">
              <Progress
                value={overallProgress}
                size="md"
                className="flex-1"
                tone={activeSession.status === 'failed' ? 'danger' : activeSession.status === 'completed' ? 'success' : 'brand'}
              />
              <span className="tabular text-sm font-medium text-fg">{overallProgress}%</span>
            </div>

            {agents ? <AgentGraph agents={agents} className="mt-6" /> : null}
          </Card>

          {agents && pipeline ? (
            <AgentPipelineSection capabilities={pipeline.agents} agentStatus={agents} />
          ) : null}

          {live && stream.logs.length ? <AgentConsole logs={stream.logs} height={200} /> : null}

          <ResearchAgentResults session={activeSession} />
        </div>
      )}
    </PageContainer>
  );
}
