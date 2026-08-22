import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface WizardStep {
  id: string;
  label: string;
  description: string;
}

export function WizardStepper({
  steps,
  current,
  onSelect,
  className,
}: {
  steps: WizardStep[];
  current: number;
  onSelect?: (index: number) => void;
  className?: string;
}) {
  return (
    <ol className={cn('flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2', className)}>
      {steps.map((step, index) => {
        const done = index < current;
        const active = index === current;
        const reachable = index <= current;

        return (
          <li key={step.id} className="flex flex-1 items-center gap-2">
            <button
              type="button"
              disabled={!reachable || !onSelect}
              onClick={() => onSelect?.(index)}
              className={cn(
                'flex min-w-0 flex-1 items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors',
                active
                  ? 'border-[var(--brand)] bg-brand-soft'
                  : done
                    ? 'border-line bg-surface-2/60 hover:bg-surface-2'
                    : 'border-line bg-surface-2/30 opacity-70',
                reachable && onSelect && !active && 'cursor-pointer',
              )}
            >
              <span
                className={cn(
                  'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold transition-colors',
                  done
                    ? 'bg-good text-white'
                    : active
                      ? 'bg-[linear-gradient(135deg,var(--brand),var(--accent))] text-white'
                      : 'bg-surface-3 text-fg-muted',
                )}
              >
                {done ? <Check className="h-3.5 w-3.5" aria-hidden /> : index + 1}
              </span>
              <span className="min-w-0">
                <span
                  className={cn(
                    'block truncate text-[13px] font-medium',
                    active || done ? 'text-fg' : 'text-fg-secondary',
                  )}
                >
                  {step.label}
                </span>
                <span className="block truncate text-[11px] text-fg-muted">{step.description}</span>
              </span>
            </button>

            {index < steps.length - 1 ? (
              <span className="hidden h-px w-4 shrink-0 bg-line sm:block" aria-hidden>
                {done ? (
                  <motion.span
                    layout
                    className="block h-px w-full bg-good"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                  />
                ) : null}
              </span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
