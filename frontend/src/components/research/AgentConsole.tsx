import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Terminal } from 'lucide-react';
import { cn, formatTime } from '@/lib/utils';
import type { AgentLogEntry, LogLevel } from '@/types';

const LEVEL_TONE: Record<LogLevel, string> = {
  info: 'text-fg-secondary',
  success: 'text-good',
  warn: 'text-warning',
  error: 'text-critical',
};

const LEVEL_MARK: Record<LogLevel, string> = {
  info: '›',
  success: '✓',
  warn: '!',
  error: '✕',
};

/** Rolling execution log — the text channel beside the graph. */
export function AgentConsole({
  logs,
  className,
  height = 220,
}: {
  logs: AgentLogEntry[];
  className?: string;
  height?: number;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [logs]);

  return (
    <div className={cn('overflow-hidden rounded-xl border border-line bg-surface-2/40', className)}>
      <div className="flex items-center gap-2 border-b border-line px-3.5 py-2">
        <Terminal className="h-3.5 w-3.5 text-fg-muted" aria-hidden />
        <span className="text-[12px] font-medium text-fg-secondary">Execution log</span>
        <span className="tabular ml-auto text-[11px] text-fg-muted">{logs.length} events</span>
      </div>

      <div
        ref={scrollRef}
        className="overflow-y-auto px-3.5 py-2.5 font-mono text-[11.5px] leading-relaxed"
        style={{ height }}
        role="log"
        aria-live="polite"
      >
        {logs.length === 0 ? (
          <p className="py-6 text-center text-fg-muted">Waiting for the first agent event…</p>
        ) : (
          <AnimatePresence initial={false}>
            {logs.map((entry) => (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2 }}
                className="flex gap-2.5 py-0.5"
              >
                <span className="shrink-0 text-fg-muted">{formatTime(entry.timestamp)}</span>
                <span className={cn('shrink-0', LEVEL_TONE[entry.level])}>
                  {LEVEL_MARK[entry.level]}
                </span>
                <span className={cn('min-w-0', LEVEL_TONE[entry.level])}>{entry.message}</span>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
