import { History } from 'lucide-react';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { cn, formatRelativeTime, truncate } from '@/lib/utils';
import type { ResearchSession } from '@/types';

interface RunHistoryStripProps {
  sessions: ResearchSession[];
  activeId: string | null;
  onSelect: (id: string) => void;
}

/** Quick-switch strip so the workspace can reopen a recent run's real pipeline
 * state instead of only ever showing the one just submitted. */
export function RunHistoryStrip({ sessions, activeId, onSelect }: RunHistoryStripProps) {
  if (!sessions.length) return null;

  return (
    <div className="mb-5">
      <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
        <History className="h-3.5 w-3.5" aria-hidden />
        Recent runs
      </p>
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {sessions.map((session) => (
          <button
            key={session.id}
            type="button"
            onClick={() => onSelect(session.id)}
            className={cn(
              'flex min-w-56 shrink-0 flex-col gap-1.5 rounded-xl border px-3.5 py-2.5 text-left transition-colors',
              session.id === activeId
                ? 'border-[var(--brand)] bg-brand-soft'
                : 'border-line bg-surface-2/50 hover:border-line-strong hover:bg-surface-2',
            )}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="truncate text-[12.5px] font-medium text-fg">
                {truncate(session.title, 34)}
              </span>
              <StatusBadge status={session.status} />
            </span>
            <span className="text-[11px] text-fg-muted">
              {formatRelativeTime(session.updatedAt)}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
