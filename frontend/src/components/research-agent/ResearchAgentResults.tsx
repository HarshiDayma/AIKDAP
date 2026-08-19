import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, BookOpen, Database, FileText, Layers, Route } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import type { ResearchSessionDetail } from '@/types';

interface ResearchAgentResultsProps {
  session: ResearchSessionDetail;
}

/**
 * Real output summary once the pipeline finishes — counts come straight from
 * the persisted session document, never fabricated. Links out to the
 * existing, already-polished Workspace page for full synopsis/paper/roadmap
 * browsing rather than re-implementing that view here.
 */
export function ResearchAgentResults({ session }: ResearchAgentResultsProps) {
  const navigate = useNavigate();

  if (session.status === 'failed') {
    const failedAgent = session.agents.find((agent) => agent.state === 'failed');
    return (
      <Card className="border-[color-mix(in_oklab,var(--critical)_35%,transparent)] p-5">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-critical" aria-hidden />
          <div>
            <h3 className="text-[15px] font-semibold text-critical">Research run failed</h3>
            <p className="mt-1 text-[13px] leading-relaxed text-fg-secondary">
              {failedAgent
                ? `${failedAgent.name}: ${failedAgent.message}`
                : 'The run did not complete — check the agent cards above for details.'}
            </p>
          </div>
        </div>
      </Card>
    );
  }

  if (session.status !== 'completed') return null;

  const stats = [
    { icon: BookOpen, label: 'Papers analysed', value: session.papers.length },
    { icon: Database, label: 'Datasets found', value: session.datasets.length },
    { icon: Layers, label: 'Tech recommendations', value: session.techStack.length },
    { icon: Route, label: 'Roadmap phases', value: session.roadmap.length },
  ];

  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center gap-2">
        <FileText className="h-4 w-4 text-good" aria-hidden />
        <h3 className="text-[15px] font-semibold text-fg">Research output</h3>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-xl border border-line bg-surface-2/40 p-3.5">
            <stat.icon className="h-4 w-4 text-fg-muted" aria-hidden />
            <p className="tabular mt-2 text-xl font-semibold text-fg">{stat.value}</p>
            <p className="mt-0.5 text-[11px] text-fg-muted">{stat.label}</p>
          </div>
        ))}
      </div>

      {session.synopsis ? (
        <p className="mt-4 line-clamp-3 text-[13px] leading-relaxed text-fg-secondary">
          {session.synopsis.abstract}
        </p>
      ) : null}

      <Button
        variant="primary"
        className="mt-4 w-full justify-center sm:w-auto"
        onClick={() => navigate(`/research/${session.id}`)}
      >
        Open full research workspace
        <ArrowRight className="h-4 w-4" aria-hidden />
      </Button>
    </Card>
  );
}
