import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, Check, Loader2 } from 'lucide-react';
import { cn, compactNumber } from '@/lib/utils';
import { AGENT_META } from '@/lib/constants';
import { Progress } from '@/components/ui/progress';
import type { AgentKey, AgentState, AgentStatus } from '@/types';

const PARALLEL: AgentKey[] = ['paper_search', 'internet_research', 'dataset', 'tech_stack'];

interface Edge {
  id: string;
  path: string;
  active: boolean;
  done: boolean;
}

const STATE_RING: Record<AgentState, string> = {
  idle: 'border-line',
  queued: 'border-line',
  running: 'border-[var(--brand)]',
  completed: 'border-[color-mix(in_oklab,var(--good)_55%,transparent)]',
  failed: 'border-[color-mix(in_oklab,var(--critical)_60%,transparent)]',
};

/**
 * Live workflow graph. The orchestrator fans out to four parallel agents which
 * rejoin at synthesis — the same topology as the LangGraph run. Edge geometry is
 * measured from the laid-out nodes, so connectors stay attached at any width.
 */
export function AgentGraph({
  agents,
  className,
}: {
  agents: AgentStatus[];
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [size, setSize] = useState({ width: 0, height: 0 });

  const byKey = new Map(agents.map((agent) => [agent.key, agent]));
  const orchestrator = byKey.get('orchestrator');
  const synthesis = byKey.get('synthesis');

  // Serialised state drives re-measurement without depending on object identity.
  const stateSignature = agents.map((agent) => `${agent.key}:${agent.state}`).join('|');

  const measure = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const base = container.getBoundingClientRect();
    setSize({ width: base.width, height: base.height });

    const stateOf = (key: string) =>
      stateSignature
        .split('|')
        .find((entry) => entry.startsWith(`${key}:`))
        ?.split(':')[1];

    const anchor = (key: AgentKey, side: 'left' | 'right') => {
      const node = container.querySelector<HTMLElement>(`[data-agent="${key}"]`);
      if (!node) return null;
      const rect = node.getBoundingClientRect();
      return {
        x: (side === 'right' ? rect.right : rect.left) - base.left,
        y: rect.top + rect.height / 2 - base.top,
      };
    };

    const curve = (from: { x: number; y: number }, to: { x: number; y: number }) => {
      const midX = (from.x + to.x) / 2;
      return `M${from.x},${from.y} C${midX},${from.y} ${midX},${to.y} ${to.x},${to.y}`;
    };

    const next: Edge[] = [];
    const synthesisState = stateOf('synthesis');

    for (const key of PARALLEL) {
      const agentState = stateOf(key);

      const fanOutFrom = anchor('orchestrator', 'right');
      const fanOutTo = anchor(key, 'left');
      if (fanOutFrom && fanOutTo) {
        next.push({
          id: `orch-${key}`,
          path: curve(fanOutFrom, fanOutTo),
          active: agentState === 'running',
          done: agentState === 'completed',
        });
      }

      const joinFrom = anchor(key, 'right');
      const joinTo = anchor('synthesis', 'left');
      if (joinFrom && joinTo) {
        next.push({
          id: `${key}-syn`,
          path: curve(joinFrom, joinTo),
          active: synthesisState === 'running',
          done: agentState === 'completed' && synthesisState === 'completed',
        });
      }
    }

    setEdges(next);
  }, [stateSignature]);

  useLayoutEffect(() => {
    measure();
  }, [measure]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(container);
    return () => observer.disconnect();
  }, [measure]);

  return (
    <div
      ref={containerRef}
      className={cn(
        'relative grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1fr)] lg:items-center',
        className,
      )}
    >
      {/* Edges — hidden on small screens where the graph stacks vertically. */}
      <svg
        className="pointer-events-none absolute inset-0 hidden lg:block"
        width={size.width}
        height={size.height}
        aria-hidden
      >
        {edges.map((edge) => (
          <g key={edge.id}>
            <path d={edge.path} fill="none" stroke="var(--grid)" strokeWidth={1.5} />
            {edge.done ? (
              <path d={edge.path} fill="none" stroke="var(--good)" strokeWidth={1.5} opacity={0.55} />
            ) : null}
            {edge.active ? (
              <path
                d={edge.path}
                fill="none"
                stroke="var(--brand)"
                strokeWidth={2}
                className="animate-dash"
              />
            ) : null}
          </g>
        ))}
      </svg>

      <div className="relative z-10">
        {orchestrator ? <AgentNode agent={orchestrator} accent /> : null}
      </div>

      <div className="relative z-10 space-y-3">
        {PARALLEL.map((key) => {
          const agent = byKey.get(key);
          return agent ? <AgentNode key={key} agent={agent} /> : null;
        })}
      </div>

      <div className="relative z-10">
        {synthesis ? <AgentNode agent={synthesis} accent /> : null}
      </div>
    </div>
  );
}

function AgentNode({ agent, accent }: { agent: AgentStatus; accent?: boolean }) {
  const meta = AGENT_META[agent.key];
  const running = agent.state === 'running';

  return (
    <motion.div
      layout
      data-agent={agent.key}
      className={cn(
        'glass relative rounded-xl border p-3.5 transition-colors duration-300',
        STATE_RING[agent.state],
        running && 'shadow-[0_0_0_1px_var(--brand),0_12px_32px_-16px_var(--brand)]',
        agent.state === 'idle' && 'opacity-60',
        accent && 'lg:py-4',
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-base',
            running ? 'animate-pulse-ring bg-brand-soft' : 'bg-surface-3',
          )}
          aria-hidden
        >
          {meta.emoji}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="truncate text-[13px] font-semibold text-fg">{agent.name}</p>
            <StateIcon state={agent.state} />
          </div>
          <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-fg-secondary">
            {agent.message}
          </p>
        </div>
      </div>

      {agent.state !== 'idle' && agent.state !== 'queued' ? (
        <>
          <Progress
            value={agent.progress}
            className="mt-3"
            tone={
              agent.state === 'failed' ? 'danger' : agent.state === 'completed' ? 'success' : 'brand'
            }
          />
          <div className="mt-2 flex items-center justify-between text-[11px] text-fg-muted">
            <span className="tabular">
              {agent.itemsFound > 0 ? `${agent.itemsFound} results` : '—'}
            </span>
            <span className="tabular">{compactNumber(agent.tokensUsed)} tokens</span>
          </div>
        </>
      ) : null}
    </motion.div>
  );
}

function StateIcon({ state }: { state: AgentState }) {
  if (state === 'running') {
    return <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-brand" aria-label="Running" />;
  }
  if (state === 'completed') {
    return <Check className="h-3.5 w-3.5 shrink-0 text-good" aria-label="Completed" />;
  }
  if (state === 'failed') {
    return <AlertCircle className="h-3.5 w-3.5 shrink-0 text-critical" aria-label="Failed" />;
  }
  return (
    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-fg-muted" aria-label="Waiting" />
  );
}
