import { motion } from 'framer-motion';
import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Sparkline } from '@/components/charts/Sparkline';
import { cn, compactNumber } from '@/lib/utils';
import type { KpiMetric } from '@/types';

const SERIES = ['var(--series-2)', 'var(--series-4)', 'var(--series-1)', 'var(--series-3)'];

/**
 * Stat tile: label · value · delta (signed, vs a named period, coloured by
 * direction × whether up is good) · 12-point trend. Delta wears an arrow icon
 * as well as colour so the direction never depends on hue alone.
 */
export function KpiCard({
  metric,
  index = 0,
  icon,
}: {
  metric: KpiMetric;
  index?: number;
  icon?: React.ReactNode;
}) {
  const good = metric.direction === 'flat'
    ? null
    : (metric.direction === 'up') === metric.upIsGood;
  const DeltaIcon =
    metric.direction === 'up' ? ArrowUpRight : metric.direction === 'down' ? ArrowDownRight : ArrowRight;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.06, ease: [0.22, 1, 0.36, 1] }}
    >
      <Card className="relative overflow-hidden p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[13px] text-fg-secondary">{metric.label}</p>
            <p className="mt-2 text-[30px] font-semibold leading-none tracking-tight text-fg">
              {compactNumber(metric.value)}
              {metric.unit ? (
                <span className="ml-1 text-base font-medium text-fg-muted">{metric.unit}</span>
              ) : null}
            </p>
          </div>
          {icon ? (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
              {icon}
            </span>
          ) : null}
        </div>

        <div className="mt-3 flex items-center gap-2">
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[12px] font-medium',
              good === null
                ? 'bg-surface-3 text-fg-secondary'
                : good
                  ? 'bg-[color-mix(in_oklab,var(--good)_16%,transparent)] text-good'
                  : 'bg-[color-mix(in_oklab,var(--critical)_14%,transparent)] text-critical',
            )}
          >
            <DeltaIcon className="h-3 w-3" aria-hidden />
            {metric.deltaPct > 0 ? '+' : ''}
            {metric.deltaPct.toFixed(1)}%
          </span>
          <span className="truncate text-[11px] text-fg-muted">{metric.comparisonLabel}</span>
        </div>

        <Sparkline
          data={metric.spark}
          color={SERIES[index % SERIES.length]}
          height={44}
          className="mt-4"
          ariaLabel={`${metric.label} trend over the last 12 periods`}
        />
      </Card>
    </motion.div>
  );
}
