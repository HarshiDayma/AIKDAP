import { motion } from 'framer-motion';
import { cn, clamp } from '@/lib/utils';

interface ProgressProps {
  value: number;
  className?: string;
  /** Meter severity: the fill carries state, the track is a lighter step. */
  tone?: 'brand' | 'success' | 'warning' | 'danger' | 'neutral';
  size?: 'sm' | 'md';
  label?: string;
  showValue?: boolean;
  indeterminate?: boolean;
}

const TONE_FILL: Record<NonNullable<ProgressProps['tone']>, string> = {
  brand: 'bg-[linear-gradient(90deg,var(--brand),var(--accent))]',
  success: 'bg-good',
  warning: 'bg-warning',
  danger: 'bg-critical',
  neutral: 'bg-fg-muted',
};

export function Progress({
  value,
  className,
  tone = 'brand',
  size = 'sm',
  label,
  showValue = false,
  indeterminate = false,
}: ProgressProps) {
  const pct = clamp(value, 0, 100);

  return (
    <div className={cn('w-full', className)}>
      {label || showValue ? (
        <div className="mb-1.5 flex items-baseline justify-between gap-3">
          {label ? <span className="text-xs text-fg-secondary">{label}</span> : <span />}
          {showValue ? (
            <span className="tabular text-xs font-medium text-fg-secondary">
              {Math.round(pct)}%
            </span>
          ) : null}
        </div>
      ) : null}

      <div
        role="progressbar"
        aria-valuenow={indeterminate ? undefined : Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
        className={cn(
          'relative w-full overflow-hidden rounded-full bg-surface-3',
          size === 'sm' ? 'h-1.5' : 'h-2.5',
        )}
      >
        {indeterminate ? (
          <motion.div
            className={cn('absolute inset-y-0 w-1/3 rounded-full', TONE_FILL[tone])}
            animate={{ x: ['-100%', '300%'] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
          />
        ) : (
          <motion.div
            className={cn('h-full rounded-full', TONE_FILL[tone])}
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ type: 'spring', stiffness: 160, damping: 26 }}
          />
        )}
      </div>
    </div>
  );
}

/** Circular variant used for compatibility and confidence scores. */
export function RadialProgress({
  value,
  size = 44,
  strokeWidth = 4,
  tone = 'brand',
  children,
}: {
  value: number;
  size?: number;
  strokeWidth?: number;
  tone?: NonNullable<ProgressProps['tone']>;
  children?: React.ReactNode;
}) {
  const pct = clamp(value, 0, 100);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const stroke: Record<NonNullable<ProgressProps['tone']>, string> = {
    brand: 'var(--brand)',
    success: 'var(--good)',
    warning: 'var(--warning)',
    danger: 'var(--critical)',
    neutral: 'var(--fg-muted)',
  };

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--surface-3)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={stroke[tone]}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference * (1 - pct / 100) }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[11px] font-semibold text-fg">
        {children ?? `${Math.round(pct)}`}
      </span>
    </div>
  );
}
