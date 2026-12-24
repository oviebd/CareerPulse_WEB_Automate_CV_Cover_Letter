import { cn } from '@/lib/utils';

const pads = { none: 'p-0', sm: 'p-4', md: 'p-6', lg: 'p-9' } as const;

export function Card({
  className,
  children,
  padding = 'md',
  hoverable = false,
}: {
  className?: string;
  children: React.ReactNode;
  padding?: keyof typeof pads;
  hoverable?: boolean;
}) {
  return (
    <div
      className={cn(
        'glass-panel rounded-card',
        hoverable && 'transition-transform duration-500 ease-[cubic-bezier(.32,.72,0,1)] hover:-translate-y-1',
        pads[padding],
        className
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn('mb-4', className)}>{children}</div>;
}

export function CardFooter({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn('mt-5', className)}>{children}</div>;
}
