import { cn } from '@/lib/utils';

export function Progress({
  value,
  className,
  colorClass,
}: {
  value: number;
  className?: string;
  colorClass?: string;
}) {
  const v = Math.min(100, Math.max(0, value));
  return (
    <div
      className={cn(
        'cp-bar w-full',
        className
      )}
    >
      <div
        className={cn(
          'h-full rounded-full transition-all duration-700',
          colorClass ??
            'bg-[var(--cp-blue)]'
        )}
        style={{ width: `${v}%` }}
      />
    </div>
  );
}
