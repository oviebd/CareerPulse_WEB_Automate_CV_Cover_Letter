'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** The big two-tone heading at the top of a page. */
export function PageTitle({
  children,
  soft,
  lead,
  actions,
  size,
  className,
}: {
  children: ReactNode;
  /** The quieter second line. */
  soft?: ReactNode;
  lead?: ReactNode;
  actions?: ReactNode;
  size?: 'small' | 'huge';
  className?: string;
}) {
  return (
    <div className={cn('cp-title-row cp-rise', className)}>
      <div>
        <h1 className="cp-title" data-size={size}>
          {children}
          {soft ? <span>{soft}</span> : null}
        </h1>
        {lead ? <p className="cp-lead">{lead}</p> : null}
      </div>
      {actions ? <div className="cp-title-actions">{actions}</div> : null}
    </div>
  );
}

/** Two or three choices, one of them on. */
export function Seg<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div className={cn('cp-seg', className)} role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}>
          {text}
        </button>
      ))}
    </div>
  );
}

/** A row of choices that can wrap. */
export function Chips<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
  className,
}: {
  label: string;
  options: readonly (readonly [T, ReactNode])[];
  value: T | null;
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('cp-chips', className)} role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          className="cp-chip"
          aria-pressed={value === key}
          disabled={disabled}
          onClick={() => onChange(key)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

/** A score out of 100. */
export function Ring({
  value,
  size = 96,
  color = 'var(--cp-blue)',
  track = 'var(--cp-control-2)',
  label,
  text,
}: {
  value: number | null;
  size?: number;
  color?: string;
  track?: string;
  label?: string;
  /** Shown in the middle in place of the score. */
  text?: string;
}) {
  const stroke = Math.max(5, size * 0.1);
  const r = (size - stroke) / 2;
  const score = Math.max(0, Math.min(100, Math.round(value ?? 0)));
  return (
    <span className="cp-ring" style={{ width: size, height: size }} role="img" aria-label={label ?? `${score} out of 100`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} fill="none" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} />
        {score > 0 ? (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={`${score} 100`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </svg>
      <b aria-hidden style={{ fontSize: text ? Math.min(size * 0.3, (size * 1.15) / text.length) : size * 0.33 }}>
        {text ?? (value == null ? '–' : score)}
      </b>
    </span>
  );
}

export function Chevron({ size = 16, dir = 'right' }: { size?: number; dir?: 'right' | 'left' | 'down' }) {
  const turn = { right: 0, left: 180, down: 90 }[dir];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flex: 'none', transform: turn ? `rotate(${turn}deg)` : undefined }}
      aria-hidden
    >
      <path d="m6 3 5 5-5 5" />
    </svg>
  );
}

export function Tick() {
  return (
    <svg className="cp-check" width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
      <path d="m3.5 9.5 3.5 3.5 7.5-8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="cp-back">
      <Chevron dir="left" />
      {children}
    </Link>
  );
}

/** A button that opens a small menu. Closes on a click elsewhere, a choice or Escape. */
export function Menu({
  label,
  trigger,
  triggerClass = 'cp-round',
  up,
  align = 'right',
  children,
  className,
}: {
  label?: string;
  trigger?: ReactNode;
  triggerClass?: string;
  up?: boolean;
  align?: 'left' | 'right' | 'fill';
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', key);
    };
  }, [open]);

  return (
    <div className={cn('cp-menu-wrap', className)} ref={box}>
      <button
        ref={button}
        type="button"
        className={triggerClass}
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {trigger ?? (
          <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
            <circle cx="4" cy="10" r="1.7" />
            <circle cx="10" cy="10" r="1.7" />
            <circle cx="16" cy="10" r="1.7" />
          </svg>
        )}
      </button>
      {open ? (
        <div
          className="cp-menu"
          data-up={up || undefined}
          style={align === 'left' ? { left: 0, right: 'auto' } : align === 'fill' ? { left: 0 } : undefined}
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('a, button')) setOpen(false);
          }}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

export function Waiting({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="cp-empty" role="status">
      <span className="cp-spin" aria-hidden />
      <p className="cp-h2" style={{ marginTop: 10 }}>
        {title}
      </p>
      {children ? <p className="cp-soft">{children}</p> : null}
    </div>
  );
}

export function UploadArrow() {
  return (
    <svg
      width="46"
      height="46"
      viewBox="0 0 46 46"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M23 31V8M13 18 23 8l10 10M8 38h30" />
    </svg>
  );
}
