import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import researchApi from '@/services/research';
import { queryKeys } from './useResearch';
import type { AgentLogEntry, AgentStatus, ResearchStatus } from '@/types';

const MAX_LOG_LINES = 120;

export interface AgentStreamState {
  agents: AgentStatus[];
  logs: AgentLogEntry[];
  overallProgress: number;
  status: ResearchStatus;
  connected: boolean;
}

/**
 * Subscribes to a session's live agent execution stream and keeps a rolling
 * console buffer. In mock mode this is driven by the run simulator; against the
 * real backend it consumes server-sent events.
 */
export function useAgentStream(sessionId: string | undefined, enabled = true): AgentStreamState {
  const queryClient = useQueryClient();
  const [agents, setAgents] = useState<AgentStatus[]>([]);
  const [logs, setLogs] = useState<AgentLogEntry[]>([]);
  const [overallProgress, setOverallProgress] = useState(0);
  const [status, setStatus] = useState<ResearchStatus>('queued');
  const finishedRef = useRef(false);
  const connected = Boolean(sessionId) && enabled;

  useEffect(() => {
    if (!sessionId || !enabled) return;

    finishedRef.current = false;

    const unsubscribe = researchApi.subscribeToAgents(sessionId, (event) => {
      setAgents(event.agents);
      setOverallProgress(event.overallProgress);
      setStatus(event.status);
      if (event.log) {
        setLogs((current) => [...current, event.log!].slice(-MAX_LOG_LINES));
      }

      if (event.status === 'completed' && !finishedRef.current) {
        finishedRef.current = true;
        // The run wrote its results — refresh anything showing them.
        queryClient.invalidateQueries({ queryKey: queryKeys.session(sessionId) });
        queryClient.invalidateQueries({ queryKey: ['sessions'] });
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
        queryClient.invalidateQueries({ queryKey: queryKeys.notifications });
      }
    });

    return unsubscribe;
  }, [sessionId, enabled, queryClient]);

  return useMemo(
    () => ({ agents, logs, overallProgress, status, connected }),
    [agents, logs, overallProgress, status, connected],
  );
}
