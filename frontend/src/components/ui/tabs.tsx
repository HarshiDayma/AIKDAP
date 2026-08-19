import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

export interface TabItem<T extends string = string> {
  value: T;
  label: string;
  icon?: ReactNode;
  count?: number;
  disabled?: boolean;
}

interface TabsProps<T extends string> {
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  /** `line` for page-level tabs, `pill` for compact in-card switches. */
  variant?: 'line' | 'pill';
  ariaLabel?: string;
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  className,
  variant = 'line',
  ariaLabel = 'Tabs',
}: TabsProps<T>) {
  const layoutId = useId();
  const listRef = useRef<HTMLDivElement>(null);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const enabled = items.filter((item) => !item.disabled);
    const index = enabled.findIndex((item) => item.value === value);
    const next =
      event.key === 'ArrowRight'
        ? enabled[(index + 1) % enabled.length]
        : enabled[(index - 1 + enabled.length) % enabled.length];
    onChange(next.value);
    listRef.current
      ?.querySelector<HTMLButtonElement>(`[data-tab-value="${next.value}"]`)
      ?.focus();
  };

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
      className={cn(
        'no-scrollbar flex items-center gap-1 overflow-x-auto',
        variant === 'line' ? 'border-b border-line' : 'rounded-lg bg-surface-2 p-1',
        className,
      )}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            data-tab-value={item.value}
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            disabled={item.disabled}
            onClick={() => onChange(item.value)}
            className={cn(
              'relative inline-flex items-center gap-2 whitespace-nowrap text-sm font-medium transition-colors duration-200 disabled:opacity-40',
              variant === 'line'
                ? 'px-3.5 py-2.5'
                : 'rounded-md px-3 py-1.5',
              active ? 'text-fg' : 'text-fg-muted hover:text-fg-secondary',
            )}
          >
            {/* The indicator sits under the label, which keeps its own stacking level. */}
            {active ? (
              <motion.span
                layoutId={`tab-indicator-${layoutId}`}
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                className={cn(
                  'absolute',
                  variant === 'line'
                    ? '-bottom-px left-2 right-2 h-0.5 rounded-full bg-[linear-gradient(90deg,var(--brand),var(--accent))]'
                    : 'inset-0 rounded-md border border-line bg-surface',
                )}
              />
            ) : null}

            <span className="relative z-10 inline-flex items-center gap-2">
              {item.icon}
              {item.label}
              {typeof item.count === 'number' ? (
                <span
                  className={cn(
                    'tabular rounded-full px-1.5 py-0.5 text-[11px]',
                    active ? 'bg-brand-soft text-brand' : 'bg-surface-3 text-fg-muted',
                  )}
                >
                  {item.count}
                </span>
              ) : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function TabPanel({
  value,
  active,
  children,
  className,
}: {
  value: string;
  active: boolean;
  children: ReactNode;
  className?: string;
}) {
  if (!active) return null;
  return (
    <motion.div
      key={value}
      role="tabpanel"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
