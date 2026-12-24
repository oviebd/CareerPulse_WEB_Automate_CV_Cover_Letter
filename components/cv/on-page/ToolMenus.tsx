'use client';

import { CalendarDays, Check, Link2, RotateCcw, Type } from 'lucide-react';
import { CV_TEXT_FONTS } from '@/src/config/templateConfig';
import { TEXT_SIZE } from '@/lib/cv-text-format';
import type { EntryDetail } from '@/lib/cv-new-entry';

/** What opens below the font, size, colour and detail buttons. */

/** Keeps the cursor in the text on the page while something is pressed. */
const keepCursor = (e: { preventDefault: () => void }) => e.preventDefault();

const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 36];

const COLORS: [string, string][] = [
  ['#0f172a', 'Black'],
  ['#475569', 'Dark grey'],
  ['#94a3b8', 'Grey'],
  ['#ffffff', 'White'],
  ['#2563eb', 'Blue'],
  ['#0891b2', 'Cyan'],
  ['#0f766e', 'Teal'],
  ['#15803d', 'Green'],
  ['#b45309', 'Amber'],
  ['#dc2626', 'Red'],
  ['#be185d', 'Pink'],
  ['#7c3aed', 'Purple'],
];

export function FontMenu({
  font,
  faces,
  onPick,
}: {
  font: string;
  /** The fonts themselves, so each name shows how it looks. */
  faces: string;
  /** Undefined goes back to the font of the CV. */
  onPick: (font: string | undefined) => void;
}) {
  return (
    <div className="pe-options" role="listbox" aria-label="Font">
      <style>{faces}</style>
      <button type="button" role="option" aria-selected={false} onMouseDown={keepCursor} onClick={() => onPick(undefined)}>
        <RotateCcw aria-hidden />
        Font of the CV
      </button>
      {CV_TEXT_FONTS.map((name) => (
        <button
          key={name}
          type="button"
          role="option"
          aria-selected={name === font}
          style={{ fontFamily: `'${name}', sans-serif` }}
          onMouseDown={keepCursor}
          onClick={() => onPick(name)}
        >
          {name}
          {name === font ? <Check aria-hidden /> : null}
        </button>
      ))}
    </div>
  );
}

export function SizeMenu({
  size,
  onPick,
}: {
  size: number;
  onPick: (size: number | undefined) => void;
}) {
  return (
    <div className="pe-options" role="listbox" aria-label="Text size">
      <button type="button" role="option" aria-selected={false} onMouseDown={keepCursor} onClick={() => onPick(undefined)}>
        <RotateCcw aria-hidden />
        Normal size
      </button>
      {SIZES.map((n) => (
        <button
          key={n}
          type="button"
          role="option"
          aria-selected={n === size}
          onMouseDown={keepCursor}
          onClick={() => onPick(n)}
        >
          {n}
          {n === size ? <Check aria-hidden /> : null}
        </button>
      ))}
    </div>
  );
}

export const nextSize = (size: number, step: 1 | -1) =>
  Math.min(TEXT_SIZE.max, Math.max(TEXT_SIZE.min, Math.round(size) + step));

export function ColorMenu({
  color,
  accent,
  onPick,
}: {
  color: string;
  accent: string;
  onPick: (color: string | undefined) => void;
}) {
  const own = accent.toLowerCase();
  const colors: [string, string][] = COLORS.some(([c]) => c === own)
    ? COLORS
    : [[own, 'Accent colour'], ...COLORS];
  return (
    <div className="pe-colors" role="group" aria-label="Text colour">
      <div className="pe-swatches">
        {colors.map(([value, name]) => (
          <button
            key={value}
            type="button"
            className="pe-swatch"
            style={{ background: value }}
            aria-label={name}
            title={name}
            aria-pressed={value === color}
            onMouseDown={keepCursor}
            onClick={() => onPick(value)}
          />
        ))}
      </div>
      <div className="pe-box-actions">
        <button type="button" className="pe-tool" onMouseDown={keepCursor} onClick={() => onPick(undefined)}>
          <RotateCcw aria-hidden />
          Normal colour
        </button>
        <label className="pe-tool pe-any-color">
          <input
            type="color"
            value={/^#[0-9a-f]{6}$/.test(color) ? color : '#0f172a'}
            onChange={(e) => onPick(e.target.value)}
          />
          Any colour
        </label>
      </div>
    </div>
  );
}

export function DetailMenu({
  items,
  onPick,
}: {
  items: EntryDetail[];
  onPick: (detail: EntryDetail) => void;
}) {
  const icons = { text: Type, dates: CalendarDays, link: Link2 };
  return (
    <div className="pe-options" role="menu" aria-label="Add a detail">
      {items.map((detail) => {
        const Icon = icons[detail.kind];
        return (
          <button
            key={detail.key}
            type="button"
            role="menuitem"
            onMouseDown={keepCursor}
            onClick={() => onPick(detail)}
          >
            <Icon aria-hidden />
            {detail.label}
          </button>
        );
      })}
    </div>
  );
}
