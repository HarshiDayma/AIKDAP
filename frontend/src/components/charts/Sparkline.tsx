import { useMemo } from 'react';
import { useMeasure } from '@/hooks/useMeasure';
import { cn } from '@/lib/utils';

interface SparklineProps {
  data: number[];
  /** Series color — a CSS color or var(). Marks carry color; text never does. */
  color?: string;
  height?: number;
  className?: string;
  /** Wash under the line, at the documented ~10% opacity. */
  showArea?: boolean;
  ariaLabel?: string;
}

/**
 * Single-series trend line: 2px stroke, ≥8px end marker with a 2px surface ring
 * so it stays legible where it crosses the line. One series → no legend; the
 * tile's label says what is plotted.
 */
export function Sparkline({
  data,
  color = 'var(--brand)',
  height = 40,
  className,
  showArea = true,
  ariaLabel,
}: SparklineProps) {
  const { ref, width } = useMeasure<HTMLDivElement>();

  const geometry = useMemo(() => {
    if (!width || data.length < 2) return null;

    const padding = 5;
    const innerWidth = width - padding * 2;
    const innerHeight = height - padding * 2;
    const min = Math.min(...data);
    const max = Math.max(...data);
    const span = max - min || 1;

    const points = data.map((value, index) => ({
      x: padding + (index / (data.length - 1)) * innerWidth,
      y: padding + innerHeight - ((value - min) / span) * innerHeight,
    }));

    const line = points
      .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(2)},${point.y.toFixed(2)}`)
      .join(' ');

    const area = `${line} L${points[points.length - 1].x.toFixed(2)},${height} L${points[0].x.toFixed(2)},${height} Z`;

    return { line, area, last: points[points.length - 1] };
  }, [data, width, height]);

  return (
    <div ref={ref} className={cn('w-full', className)} style={{ height }}>
      {geometry ? (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={ariaLabel ?? 'Trend over the last 12 periods'}
        >
          {showArea ? <path d={geometry.area} fill={color} fillOpacity={0.1} /> : null}
          <path
            d={geometry.line}
            fill="none"
            stroke={color}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* End marker: 8px diameter with a 2px surface ring. */}
          <circle
            cx={geometry.last.x}
            cy={geometry.last.y}
            r={4}
            fill={color}
            stroke="var(--surface)"
            strokeWidth={2}
          />
        </svg>
      ) : null}
    </div>
  );
}
