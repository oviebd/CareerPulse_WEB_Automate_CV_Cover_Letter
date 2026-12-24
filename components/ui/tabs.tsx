'use client';

import { cn } from '@/lib/utils';

export function Tabs({
  tabs,
  value,
  onChange,
  className,
}: {
  tabs: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
}) {
  return (
    <div className={cn('-mx-1 flex gap-2 overflow-x-auto p-1 [scrollbar-width:none]', className)} role="group">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          className="cp-chip"
          aria-pressed={value === t.id}
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
