import { cva } from 'class-variance-authority';

/**
 * Shared class-variance definitions. They live apart from the components so the
 * component modules stay component-only (React Fast Refresh requirement).
 */

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)] active:scale-[0.98] select-none',
  {
    variants: {
      variant: {
        primary:
          'bg-[linear-gradient(120deg,var(--brand),color-mix(in_oklab,var(--accent)_65%,var(--brand)))] text-brand-fg shadow-[0_6px_20px_-8px_var(--brand)] hover:shadow-[0_10px_28px_-8px_var(--brand)] hover:brightness-110',
        secondary:
          'bg-surface-2 text-fg border border-line hover:bg-surface-3 hover:border-line-strong',
        outline: 'border border-line-strong bg-transparent text-fg hover:bg-surface-2',
        ghost: 'text-fg-secondary hover:bg-surface-2 hover:text-fg',
        subtle: 'bg-brand-soft text-brand hover:brightness-110',
        danger: 'bg-critical text-white hover:brightness-110',
        link: 'text-brand underline-offset-4 hover:underline p-0 h-auto',
      },
      size: {
        xs: 'h-7 px-2.5 text-xs',
        sm: 'h-8 px-3 text-sm',
        md: 'h-9.5 px-4 text-sm',
        lg: 'h-11 px-5 text-[15px]',
        icon: 'h-9 w-9',
        'icon-sm': 'h-7.5 w-7.5',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'md' },
  },
);

export const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap',
  {
    variants: {
      variant: {
        neutral: 'border-line bg-surface-2 text-fg-secondary',
        brand: 'border-transparent bg-brand-soft text-brand',
        accent: 'border-transparent bg-accent-soft text-accent',
        success: 'border-transparent bg-[color-mix(in_oklab,var(--good)_16%,transparent)] text-good',
        warning:
          'border-transparent bg-[color-mix(in_oklab,var(--warning)_18%,transparent)] text-warning',
        danger:
          'border-transparent bg-[color-mix(in_oklab,var(--critical)_16%,transparent)] text-critical',
        info: 'border-transparent bg-[color-mix(in_oklab,var(--info)_16%,transparent)] text-info',
        outline: 'border-line-strong bg-transparent text-fg-secondary',
      },
      size: {
        sm: 'px-2 py-0.5 text-[11px]',
        md: 'px-2.5 py-1 text-xs',
      },
    },
    defaultVariants: { variant: 'neutral', size: 'sm' },
  },
);
