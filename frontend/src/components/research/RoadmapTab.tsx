import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CircleCheck, Circle, Clock, Route, ShieldAlert } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { EmptyState } from '@/components/ui/empty-state';
import { cn, formatDuration } from '@/lib/utils';
import type { RoadmapPhase, RoadmapRisk } from '@/types';

const RISK: Record<RoadmapRisk, { label: string; variant: BadgeProps['variant'] }> = {
  low: { label: 'Low risk', variant: 'success' },
  medium: { label: 'Medium risk', variant: 'warning' },
  high: { label: 'High risk', variant: 'danger' },
};

export function RoadmapTab({ phases }: { phases: RoadmapPhase[] }) {
  const [selected, setSelected] = useState(phases[0]?.id ?? '');

  if (!phases.length) {
    return (
      <EmptyState
        icon={<Route className="h-5 w-5" />}
        title="No roadmap generated"
        description="Deep-dive runs produce an implementation roadmap once the synthesis step completes."
      />
    );
  }

  const totalHours = phases.reduce(
    (sum, phase) => sum + phase.tasks.reduce((inner, task) => inner + task.estimateHours, 0),
    0,
  );
  const doneHours = phases.reduce(
    (sum, phase) =>
      sum + phase.tasks.filter((task) => task.done).reduce((inner, task) => inner + task.estimateHours, 0),
    0,
  );

  return (
    <div className="space-y-5">
      {/* Flow overview */}
      <Card className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-semibold text-fg">Implementation flow</h3>
            <p className="mt-0.5 text-xs text-fg-muted">
              {phases.length} phases · {Math.round(totalHours)} estimated hours
            </p>
          </div>
          <div className="w-48">
            <Progress
              value={(doneHours / totalHours) * 100}
              label="Progress"
              showValue
              tone="success"
            />
          </div>
        </div>

        <div className="no-scrollbar flex items-stretch gap-2 overflow-x-auto pb-1">
          {phases.map((phase, index) => {
            const active = phase.id === selected;
            const done = phase.tasks.every((task) => task.done);
            return (
              <div key={phase.id} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelected(phase.id)}
                  className={cn(
                    'min-w-44 rounded-xl border p-3 text-left transition-all',
                    active
                      ? 'border-[var(--brand)] bg-brand-soft shadow-[0_10px_28px_-18px_var(--brand)]'
                      : 'border-line bg-surface-2/50 hover:border-line-strong hover:bg-surface-2',
                  )}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className={cn(
                        'tabular flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold',
                        done ? 'bg-good text-white' : 'bg-surface-3 text-fg-secondary',
                      )}
                    >
                      {phase.order}
                    </span>
                    <span className="truncate text-[12.5px] font-medium text-fg">
                      {phase.title}
                    </span>
                  </span>
                  <span className="mt-1.5 block text-[11px] text-fg-muted">
                    {phase.durationLabel}
                  </span>
                </button>
                {index < phases.length - 1 ? (
                  <ArrowRight className="h-4 w-4 shrink-0 text-fg-muted" aria-hidden />
                ) : null}
              </div>
            );
          })}
        </div>
      </Card>

      {/* Phase detail rail */}
      <div className="relative space-y-4 pl-6">
        <span
          className="absolute bottom-4 left-[11px] top-4 w-px bg-line"
          aria-hidden
        />

        {phases.map((phase, index) => {
          const completed = phase.tasks.filter((task) => task.done).length;
          const pct = phase.tasks.length ? (completed / phase.tasks.length) * 100 : 0;
          const active = phase.id === selected;

          return (
            <motion.div
              key={phase.id}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.3, delay: Math.min(index * 0.05, 0.2) }}
              className="relative"
            >
              <span
                className={cn(
                  'absolute -left-6 top-5 flex h-6 w-6 items-center justify-center rounded-full border-2 text-[10px] font-semibold',
                  pct === 100
                    ? 'border-good bg-good text-white'
                    : active
                      ? 'border-[var(--brand)] bg-surface text-brand'
                      : 'border-line bg-surface text-fg-muted',
                )}
                aria-hidden
              >
                {phase.order}
              </span>

              <Card
                className={cn(
                  'p-5 transition-colors',
                  active && 'border-[color-mix(in_oklab,var(--brand)_45%,transparent)]',
                )}
                onClick={() => setSelected(phase.id)}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-[15px] font-semibold text-fg">{phase.title}</h3>
                    <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-fg-secondary">
                      {phase.summary}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline" icon={<Clock className="h-3 w-3" />}>
                      {phase.durationLabel}
                    </Badge>
                    <Badge
                      variant={RISK[phase.risk].variant}
                      icon={<ShieldAlert className="h-3 w-3" />}
                    >
                      {RISK[phase.risk].label}
                    </Badge>
                  </div>
                </div>

                <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
                  <div>
                    <div className="mb-2.5 flex items-baseline justify-between">
                      <h4 className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                        Tasks
                      </h4>
                      <span className="tabular text-[11px] text-fg-muted">
                        {completed}/{phase.tasks.length} ·{' '}
                        {formatDuration(
                          phase.tasks.reduce((sum, task) => sum + task.estimateHours, 0) * 3600,
                        )}
                      </span>
                    </div>
                    <Progress value={pct} tone={pct === 100 ? 'success' : 'brand'} className="mb-3" />
                    <ul className="space-y-2">
                      {phase.tasks.map((task) => (
                        <li key={task.id} className="flex items-start gap-2.5">
                          {task.done ? (
                            <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-good" aria-hidden />
                          ) : (
                            <Circle className="mt-0.5 h-4 w-4 shrink-0 text-fg-muted" aria-hidden />
                          )}
                          <span className="min-w-0 flex-1">
                            <span
                              className={cn(
                                'block text-[13px] leading-snug',
                                task.done ? 'text-fg-muted line-through' : 'text-fg-secondary',
                              )}
                            >
                              {task.title}
                            </span>
                            <span className="tabular mt-0.5 block text-[11px] text-fg-muted">
                              {task.owner} · {task.estimateHours}h
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                        Deliverables
                      </h4>
                      <ul className="space-y-1.5">
                        {phase.deliverables.map((deliverable) => (
                          <li
                            key={deliverable}
                            className="flex gap-2.5 text-[12.5px] leading-relaxed text-fg-secondary"
                          >
                            <span
                              className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                              aria-hidden
                            />
                            {deliverable}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                        Stack
                      </h4>
                      <div className="flex flex-wrap gap-1.5">
                        {phase.stack.map((item) => (
                          <Badge key={item} variant="brand">
                            {item}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </Card>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
