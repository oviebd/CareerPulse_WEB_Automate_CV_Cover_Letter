'use client';

import type { ComponentProps, ReactNode } from 'react';

export interface Column<T> {
  name: string;
  show: (row: T) => ReactNode;
}

/** The first column names the row. */
export function DataTable<T extends { id: string }>({
  label,
  columns,
  rows,
  failed,
  empty,
  minWidth = 760,
}: {
  label: string;
  columns: Column<T>[];
  /** Undefined while loading. */
  rows: T[] | undefined;
  failed?: boolean;
  empty: string;
  minWidth?: number;
}) {
  if (failed) return <p className="cp-problem">We couldn’t load this list. Reload the page to try again.</p>;
  if (!rows) return <div className="cp-wait h-64" role="status" aria-label="Loading" />;
  if (rows.length === 0) return <p className="cp-soft">{empty}</p>;
  return (
    <div className="cp-table-wrap" tabIndex={0} role="region" aria-label={label}>
      <table className="cp-table" style={{ minWidth }}>
        <thead>
          <tr>
            {columns.map((c, i) => (
              <th key={i} scope="col">
                {c.name || <span className="sr-only">Actions</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              {columns.map((c, i) =>
                i === 0 ? (
                  <th key={i} scope="row">
                    {c.show(row)}
                  </th>
                ) : (
                  <td key={i}>{c.show(row)}</td>
                )
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Field({ label, optional, ...input }: { label: string; optional?: boolean } & ComponentProps<'input'>) {
  return (
    <label className="block">
      <span className="cp-label">
        {label} {optional ? <span className="cp-soft font-normal">Optional</span> : null}
      </span>
      <input className="cp-field" {...input} />
    </label>
  );
}

export function TickRow({
  label,
  hint,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="cp-tick-row">
      <span>
        {label}
        {hint ? <span className="cp-small block">{hint}</span> : null}
      </span>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export function StatTile({ label, value, tone }: { label: string; value: string; tone?: 'dark' | 'azure' }) {
  return (
    <div className="cp-panel !rounded-[28px] !p-7" data-tone={tone}>
      <p className="cp-soft">{label}</p>
      <p className="mt-4 text-[clamp(26px,3.2vw,44px)] font-semibold leading-none tracking-[-0.045em]">{value}</p>
    </div>
  );
}
