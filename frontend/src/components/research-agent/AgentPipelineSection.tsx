import { ArrowRight } from 'lucide-react';
import { AgentCapabilityCard } from './AgentCapabilityCard';
import type { AgentCapability, AgentStatus } from '@/types';

const STAGE_TITLE: Record<AgentCapability['stage'], string> = {
  planning: 'Planning',
  parallel_research: 'Parallel research',
  synthesis: 'Synthesis',
};

const STAGE_ORDER: AgentCapability['stage'][] = ['planning', 'parallel_research', 'synthesis'];

interface AgentPipelineSectionProps {
  capabilities: AgentCapability[];
  /** Live per-agent status for the active/selected run, if any. */
  agentStatus?: AgentStatus[];
}

/**
 * Renders the real backend pipeline grouped by the LangGraph superstep each
 * agent actually runs in — planning, then the four-agent parallel fan-out,
 * then the sequential synthesis stage — with a connecting arrow between
 * stages so the flow direction reads clearly without hard-coding a fictional
 * linear chain.
 */
export function AgentPipelineSection({ capabilities, agentStatus }: AgentPipelineSectionProps) {
  const statusByKey = new Map((agentStatus ?? []).map((status) => [status.key, status]));
  const stages = STAGE_ORDER.map((stage) => ({
    stage,
    items: capabilities.filter((c) => c.stage === stage),
  })).filter((group) => group.items.length > 0);

  return (
    <div className="space-y-6">
      {stages.map((group, stageIndex) => (
        <div key={group.stage}>
          <div className="mb-3 flex items-center gap-2">
            <h3 className="text-[13px] font-semibold uppercase tracking-wider text-fg-secondary">
              {STAGE_TITLE[group.stage]}
            </h3>
            {group.items.length > 1 ? (
              <span className="text-[11px] text-fg-muted">runs in parallel</span>
            ) : null}
          </div>
          <div
            className={
              group.items.length === 1
                ? 'grid gap-4'
                : 'grid gap-4 sm:grid-cols-2 xl:grid-cols-4'
            }
          >
            {group.items.map((capability, index) => (
              <AgentCapabilityCard
                key={capability.key}
                capability={capability}
                status={statusByKey.get(capability.key)}
                index={index}
              />
            ))}
          </div>
          {stageIndex < stages.length - 1 ? (
            <div className="mt-6 flex justify-center text-fg-muted">
              <ArrowRight className="h-4 w-4 rotate-90" aria-hidden />
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}
