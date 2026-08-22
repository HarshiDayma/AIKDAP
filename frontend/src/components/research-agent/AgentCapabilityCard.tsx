import { useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, ChevronDown, ChevronUp, Terminal } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { AgentStateBadge } from '@/components/shared/StatusBadge';
import { AGENT_META } from '@/lib/constants';
import { cn, compactNumber, formatTime } from '@/lib/utils';
import { AGENT_ICON_MAP, DEFAULT_AGENT_ICON } from './icons';
import type { AgentCapability, AgentStatus } from '@/types';

const STAGE_LABEL: Record<AgentCapability['stage'], string> = {
  planning: 'Planning',
  parallel_research: 'Parallel research',
  synthesis: 'Synthesis',
};

interface AgentCapabilityCardProps {
  capability: AgentCapability;
  /** Live status for this agent, if a research run is active or completed. */
  status?: AgentStatus;
  index?: number;
}

/**
 * One card per real backend agent. Doubles as an informational card (no
 * `status`, describing what the agent does) and a live execution card (with
 * `status`, showing real progress/output/logs from the current run) — the
 * same component either way, so there is exactly one place agent identity is
 * rendered.
 */
export function AgentCapabilityCard({ capability, status, index = 0 }: AgentCapabilityCardProps) {
  const [expanded, setExpanded] = useState(false);
  const Icon = AGENT_ICON_MAP[capability.icon] ?? DEFAULT_AGENT_ICON;
  const isLive = Boolean(status);
  const state = status?.state ?? 'idle';
  const hasLogs = (status?.logs.length ?? 0) > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, delay: Math.min(index * 0.05, 0.3) }}
    >
      <Card
        interactive
        className={cn(
          'flex h-full flex-col p-5 transition-colors duration-300',
          state === 'running' && 'border-[var(--brand)] shadow-[0_0_0_1px_var(--brand)]',
          state === 'failed' && 'border-[color-mix(in_oklab,var(--critical)_50%,transparent)]',
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className={cn(
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                state === 'running' ? 'animate-pulse-ring bg-brand-soft text-brand' : 'bg-surface-3 text-fg-secondary',
              )}
              aria-hidden
            >
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-fg">{capability.name}</p>
              <p className="mt-0.5 text-[12px] text-fg-muted">{capability.role}</p>
            </div>
          </div>
          {isLive ? (
            <AgentStateBadge state={state} />
          ) : (
            <Badge variant="outline">{STAGE_LABEL[capability.stage]}</Badge>
          )}
        </div>

        <p className="mt-3.5 flex-1 text-[13px] leading-relaxed text-fg-secondary">
          {capability.description}
        </p>

        {/* Live message + progress */}
        {isLive && state !== 'idle' ? (
          <div className="mt-3.5">
            <p
              className={cn(
                'line-clamp-2 text-[12.5px] leading-relaxed',
                state === 'failed' ? 'text-critical' : 'text-fg-secondary',
              )}
            >
              {state === 'failed' ? <AlertCircle className="mr-1 inline h-3.5 w-3.5 -translate-y-px" /> : null}
              {status?.message}
            </p>
            {state !== 'failed' ? (
              <Progress
                value={status?.progress ?? 0}
                className="mt-2"
                tone={state === 'completed' ? 'success' : 'brand'}
              />
            ) : null}
            <div className="mt-2 flex items-center justify-between text-[11px] text-fg-muted">
              <span className="tabular">
                {status && status.itemsFound > 0 ? `${status.itemsFound} results` : '—'}
              </span>
              <span className="tabular">{compactNumber(status?.tokensUsed ?? 0)} tokens</span>
            </div>
          </div>
        ) : null}

        {/* Backend module + dependency provenance */}
        <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-line pt-3.5">
          <span className="text-[10.5px] uppercase tracking-wider text-fg-muted">Module</span>
          {capability.backendModules.map((mod) => (
            <code
              key={mod}
              className="rounded bg-surface-3 px-1.5 py-0.5 font-mono text-[11px] text-accent"
            >
              {mod}
            </code>
          ))}
        </div>
        {capability.dependsOn.length > 0 ? (
          <p className="mt-1.5 text-[11px] text-fg-muted">
            Waits for {capability.dependsOn.map((key) => AGENT_META[key].name).join(', ')}
          </p>
        ) : (
          <p className="mt-1.5 text-[11px] text-fg-muted">Entry point — starts every run</p>
        )}

        {/* Inspectable log output */}
        {isLive && hasLogs ? (
          <div className="mt-3">
            <button
              type="button"
              onClick={() => setExpanded((current) => !current)}
              className="flex w-full items-center gap-1.5 text-[11.5px] font-medium text-brand hover:underline"
              aria-expanded={expanded}
            >
              <Terminal className="h-3.5 w-3.5" aria-hidden />
              {expanded ? 'Hide' : 'Inspect'} output ({status?.logs.length})
              {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
            {expanded ? (
              <div className="mt-2 max-h-40 space-y-1 overflow-y-auto rounded-lg border border-line bg-surface-2/50 p-2.5 font-mono text-[11px] leading-relaxed">
                {status?.logs.map((log) => (
                  <div key={log.id} className="flex gap-2">
                    <span className="shrink-0 text-fg-muted">{formatTime(log.timestamp)}</span>
                    <span
                      className={cn(
                        log.level === 'error' && 'text-critical',
                        log.level === 'warn' && 'text-warning',
                        log.level === 'success' && 'text-good',
                        log.level === 'info' && 'text-fg-secondary',
                      )}
                    >
                      {log.message}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </Card>
    </motion.div>
  );
}
