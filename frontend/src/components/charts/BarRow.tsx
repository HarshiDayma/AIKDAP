import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface BarRowProps {
  label: string;
  value: number;
  max?: number;
  color?: string;
  /** Direct label at the bar tip — the value the axis would otherwise carry. */
  valueLabel: string;
  meta?: string;
  delay?: number;
  className?: string;
}

/**
 * Horizontal bar with a direct tip label. Used where a full axis would be
 * heavier than the data it explains (agent success rates, compatibility).
 */
export function BarRow({
  label,
  value,
  max = 100,
  color = 'var(--series-2)',
  valueLabel,
  meta,
  delay = 0,
  className,
}: BarRowProps) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));

  return (
    <div className={cn('group', className)}>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2 text-[13px] text-fg-secondary">
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: color }}
            aria-hidden
          />
          <span className="truncate">{label}</span>
        </span>
        <span className="tabular shrink-0 text-[13px] font-medium text-fg">{valueLabel}</span>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-3">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: color }}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>

      {meta ? <p className="mt-1 text-[11px] text-fg-muted">{meta}</p> : null}
    </div>
  );
}
