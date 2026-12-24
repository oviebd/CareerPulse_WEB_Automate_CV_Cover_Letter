import { cn } from '@/lib/utils';

const tones = {
  default: undefined,
  success: 'good',
  warning: 'warn',
  danger: 'bad',
  info: 'blue',
} as const;

export function Badge({
  className,
  variant = 'default',
  children,
}: {
  className?: string;
  variant?: keyof typeof tones;
  children: React.ReactNode;
}) {
  return (
    <span className={cn('cp-tag', className)} data-tone={tones[variant]}>
      {children}
    </span>
  );
}
