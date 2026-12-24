import { cn } from '@/lib/utils';

export function PremiumLabel({ className }: { className?: string }) {
  return (
    <span className={cn('cp-tag shrink-0', className)} data-tone="blue">
      Premium
    </span>
  );
}
