import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useMeasure } from '@/hooks/useMeasure';
import { cn, formatNumber } from '@/lib/utils';

export interface ColumnDatum {
  label: string;
  value: number;
}

interface ColumnChartProps {
  data: ColumnDatum[];
  color?: string;
  height?: number;
  className?: string;
  valueSuffix?: string;
  /** Ticks are the values you didn't directly label — keep them. */
  tickCount?: number;
  ariaLabel: string;
}

/**
 * Single-series column chart. Bars are capped at 24px with a 4px rounded cap
 * and a square baseline, separated by a surface gap; the axis and gridlines are
 * hairline and recessive. Hover gives the per-mark tooltip.
 */
export function ColumnChart({
  data,
  color = 'var(--series-2)',
  height = 168,
  className,
  valueSuffix = '',
  tickCount = 3,
  ariaLabel,
}: ColumnChartProps) {
  const { ref, width } = useMeasure<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const layout = useMemo(() => {
    if (!width || !data.length) return null;

    const axisGutter = 34;
    const bottomGutter = 20;
    const plotWidth = width - axisGutter;
    const plotHeight = height - bottomGutter;
    const max = Math.max(...data.map((d) => d.value), 1);
    const niceMax = Math.ceil(max / 5) * 5 || 5;

    const band = plotWidth / data.length;
    const barWidth = Math.min(24, Math.max(4, band - 6));

    const bars = data.map((datum, index) => {
      const barHeight = (datum.value / niceMax) * (plotHeight - 8);
      return {
        ...datum,
        x: axisGutter + index * band + (band - barWidth) / 2,
        y: plotHeight - barHeight,
        width: barWidth,
        height: Math.max(barHeight, datum.value > 0 ? 2 : 0),
        band,
        bandX: axisGutter + index * band,
      };
    });

    const ticks = Array.from({ length: tickCount + 1 }, (_, index) => {
      const value = (niceMax / tickCount) * index;
      return { value, y: plotHeight - (value / niceMax) * (plotHeight - 8) };
    });

    return { bars, ticks, plotHeight, axisGutter, plotWidth };
  }, [data, width, height, tickCount]);

  const active = hover !== null && layout ? layout.bars[hover] : null;

  return (
    <div ref={ref} className={cn('relative w-full', className)} style={{ height }}>
      {layout ? (
        <>
          <svg width={width} height={height} role="img" aria-label={ariaLabel}>
            {layout.ticks.map((tick) => (
              <g key={tick.value}>
                <line
                  x1={layout.axisGutter}
                  x2={width}
                  y1={tick.y}
                  y2={tick.y}
                  stroke="var(--grid)"
                  strokeWidth={1}
                />
                <text
                  x={layout.axisGutter - 8}
                  y={tick.y + 3.5}
                  textAnchor="end"
                  className="tabular fill-[var(--fg-muted)] text-[10px]"
                >
                  {formatNumber(Math.round(tick.value))}
                </text>
              </g>
            ))}

            <line
              x1={layout.axisGutter}
              x2={width}
              y1={layout.plotHeight}
              y2={layout.plotHeight}
              stroke="var(--axis)"
              strokeWidth={1}
            />

            {layout.bars.map((bar, index) => (
              <g key={bar.label}>
                <rect
                  x={bar.bandX}
                  y={0}
                  width={bar.band}
                  height={layout.plotHeight}
                  fill="transparent"
                  onMouseEnter={() => setHover(index)}
                  onMouseLeave={() => setHover(null)}
                />
                <motion.rect
                  x={bar.x}
                  width={bar.width}
                  rx={4}
                  fill={color}
                  fillOpacity={hover === null || hover === index ? 1 : 0.45}
                  initial={{ y: layout.plotHeight, height: 0 }}
                  animate={{ y: bar.y, height: bar.height }}
                  transition={{ duration: 0.5, delay: index * 0.012, ease: [0.22, 1, 0.36, 1] }}
                  pointerEvents="none"
                />
                {/* Square the bar at the baseline — the 4px radius is for the data end only. */}
                <motion.rect
                  x={bar.x}
                  width={bar.width}
                  rx={0}
                  fill={color}
                  fillOpacity={hover === null || hover === index ? 1 : 0.45}
                  initial={{ y: layout.plotHeight, height: 0 }}
                  animate={{
                    y: Math.max(bar.y + 4, layout.plotHeight - Math.max(bar.height - 4, 0)),
                    height: Math.min(4, bar.height),
                  }}
                  transition={{ duration: 0.5, delay: index * 0.012, ease: [0.22, 1, 0.36, 1] }}
                  pointerEvents="none"
                />
              </g>
            ))}

            {layout.bars.map((bar, index) =>
              index % 4 === 0 ? (
                <text
                  key={`label-${bar.label}`}
                  x={bar.x + bar.width / 2}
                  y={height - 5}
                  textAnchor="middle"
                  className="tabular fill-[var(--fg-muted)] text-[10px]"
                >
                  {bar.label}
                </text>
              ) : null,
            )}
          </svg>

          {active ? (
            <div
              className="glass pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg px-2.5 py-1.5 text-xs shadow-[0_10px_30px_-12px_rgb(0_0_0_/_0.6)]"
              style={{ left: active.x + active.width / 2, top: active.y - 6 }}
            >
              <span className="block font-medium text-fg">
                {formatNumber(active.value)}
                {valueSuffix}
              </span>
              <span className="block text-fg-muted">{active.label}</span>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
