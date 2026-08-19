import { cn } from '@/lib/utils';

export function Avatar({
  initials,
  src,
  name,
  size = 'md',
  className,
}: {
  initials: string;
  src?: string | null;
  name?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const sizes = {
    sm: 'h-7 w-7 text-[11px]',
    md: 'h-8.5 w-8.5 text-xs',
    lg: 'h-11 w-11 text-sm',
  } as const;

  if (src) {
    return (
      <img
        src={src}
        alt={name ?? initials}
        className={cn('rounded-full object-cover', sizes[size], className)}
      />
    );
  }

  return (
    <span
      aria-label={name}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,var(--brand),var(--accent))] font-semibold text-white',
        sizes[size],
        className,
      )}
    >
      {initials}
    </span>
  );
}
