import { useId, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '@/lib/utils';

type Side = 'top' | 'bottom' | 'left' | 'right';

const POSITION: Record<Side, string> = {
  top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
  bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
  left: 'right-full top-1/2 -translate-y-1/2 mr-2',
  right: 'left-full top-1/2 -translate-y-1/2 ml-2',
};

interface TooltipProps {
  content: ReactNode;
  children: ReactNode;
  side?: Side;
  /** Classes for the tooltip bubble. */
  className?: string;
  /** Classes for the trigger wrapper — pass `w-full` when the trigger must fill. */
  wrapperClassName?: string;
  /** Suppress rendering (e.g. when a sidebar is expanded). */
  disabled?: boolean;
}

export function Tooltip({
  content,
  children,
  side = 'top',
  className,
  wrapperClassName,
  disabled = false,
}: TooltipProps) {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <span
      className={cn('relative inline-flex', wrapperClassName)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      aria-describedby={open ? id : undefined}
    >
      {children}
      <AnimatePresence>
        {open && !disabled ? (
          <motion.span
            id={id}
            role="tooltip"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.14 }}
            className={cn(
              'glass pointer-events-none absolute z-50 w-max max-w-64 rounded-lg px-2.5 py-1.5 text-xs leading-relaxed text-fg shadow-[0_10px_30px_-12px_rgb(0_0_0_/_0.6)]',
              POSITION[side],
              className,
            )}
          >
            {content}
          </motion.span>
        ) : null}
      </AnimatePresence>
    </span>
  );
}
