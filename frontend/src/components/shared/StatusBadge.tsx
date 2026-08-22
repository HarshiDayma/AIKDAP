import { Archive, CheckCircle2, Clock, Loader2, XCircle } from 'lucide-react';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { STATUS_LABELS } from '@/lib/constants';
import type { AgentState, ResearchStatus, ServiceState } from '@/types';

/** Status colour never carries meaning alone — every badge ships icon + label. */
const RESEARCH_STATUS: Record<
  ResearchStatus,
  { variant: BadgeProps['variant']; icon: typeof Clock; dot?: boolean }
> = {
  queued: { variant: 'neutral', icon: Clock },
  in_progress: { variant: 'info', icon: Loader2, dot: true },
  completed: { variant: 'success', icon: CheckCircle2 },
  failed: { variant: 'danger', icon: XCircle },
  archived: { variant: 'outline', icon: Archive },
};

export function StatusBadge({
  status,
  size = 'sm',
}: {
  status: ResearchStatus;
  size?: BadgeProps['size'];
}) {
  const config = RESEARCH_STATUS[status];
  const Icon = config.icon;
  return (
    <Badge
      variant={config.variant}
      size={size}
      icon={
        <Icon
          className={`h-3 w-3 ${status === 'in_progress' ? 'animate-spin [animation-duration:2.4s]' : ''}`}
          aria-hidden
        />
      }
    >
      {STATUS_LABELS[status]}
    </Badge>
  );
}

const AGENT_STATE: Record<AgentState, { variant: BadgeProps['variant']; label: string }> = {
  idle: { variant: 'outline', label: 'Idle' },
  queued: { variant: 'neutral', label: 'Queued' },
  running: { variant: 'info', label: 'Running' },
  completed: { variant: 'success', label: 'Completed' },
  failed: { variant: 'danger', label: 'Failed' },
};

export function AgentStateBadge({ state }: { state: AgentState }) {
  const config = AGENT_STATE[state];
  return (
    <Badge variant={config.variant} dot={state === 'running'}>
      {config.label}
    </Badge>
  );
}

const SERVICE_STATE: Record<
  ServiceState,
  { variant: BadgeProps['variant']; label: string; icon: typeof CheckCircle2 }
> = {
  operational: { variant: 'success', label: 'Operational', icon: CheckCircle2 },
  degraded: { variant: 'warning', label: 'Degraded', icon: Clock },
  down: { variant: 'danger', label: 'Down', icon: XCircle },
};

export function ServiceStateBadge({ state }: { state: ServiceState }) {
  const config = SERVICE_STATE[state];
  const Icon = config.icon;
  return (
    <Badge variant={config.variant} icon={<Icon className="h-3 w-3" aria-hidden />}>
      {config.label}
    </Badge>
  );
}
