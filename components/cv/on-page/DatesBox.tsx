'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { WordInput } from '@/components/cv/on-page/WordInput';
import { joinDate, splitDate, type EntryDates } from '@/lib/cv-entry-dates';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** Newest first; expected end dates can be a few years ahead. */
function yearChoices(chosen: string): string[] {
  const newest = new Date().getFullYear() + 8;
  const years = Array.from({ length: newest - 1949 }, (_, i) => String(newest - i));
  return chosen && !years.includes(chosen) ? [chosen, ...years] : years;
}

function DateRow({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  // A month alone can't be saved, so it waits here for its year.
  const [waitingMonth, setWaitingMonth] = useState('');
  const parts = splitDate(value);
  const year = parts?.year ?? '';
  const month = year ? (parts?.month ?? '') : waitingMonth;
  return (
    <>
      <div className="pe-dates-row">
        <span>{label}</span>
        <select
          aria-label={`${label} month`}
          value={month}
          disabled={disabled}
          onChange={(e) => {
            setWaitingMonth(e.target.value);
            if (year) onChange(joinDate(e.target.value, year));
          }}
        >
          <option value="">Month</option>
          {MONTHS.map((name, i) => (
            <option key={name} value={String(i + 1).padStart(2, '0')}>
              {name}
            </option>
          ))}
        </select>
        <select
          aria-label={`${label} year`}
          value={year}
          disabled={disabled}
          onChange={(e) => {
            setWaitingMonth(month);
            onChange(joinDate(month, e.target.value));
          }}
        >
          <option value="">Year</option>
          {yearChoices(year).map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>
      {parts === null ? (
        <p className="pe-hint">
          Now “{value}”. Pick a year to replace it.
        </p>
      ) : null}
    </>
  );
}

export function DatesBox({
  dates,
  title = 'Date',
  ongoing,
  onOngoing,
  style,
  closing,
  onChange,
  onClose,
}: {
  dates: EntryDates;
  /** Name of a single date. */
  title?: string;
  /** The word shown instead of an end date, such as "Present". */
  ongoing: string;
  onOngoing: (word: string) => void;
  style?: CSSProperties;
  closing?: boolean;
  onChange: (change: Partial<EntryDates>) => void;
  onClose: () => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const single = dates.end === undefined;

  useEffect(() => {
    boxRef.current?.querySelector<HTMLElement>('select, input')?.focus({ preventScroll: true });
  }, []);

  return (
    <div
      ref={boxRef}
      role="dialog"
      aria-label={single ? title : 'Dates'}
      className="pe-box pe-dates"
      data-closing={closing || undefined}
      style={style}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
    >
      {single && title !== 'Date' ? <p className="pe-box-title">{title}</p> : null}
      {dates.day ? (
        <input
          type="date"
          className="pe-input"
          aria-label={title}
          defaultValue={/^\d{4}-\d{2}-\d{2}/.exec(dates.start)?.[0] ?? ''}
          onChange={(e) => {
            // While the year is being typed it starts with zeros.
            if (!e.target.value || Number(e.target.value.slice(0, 4)) > 1900) onChange({ start: e.target.value });
          }}
        />
      ) : (
        <DateRow
          label={single ? 'Date' : 'From'}
          value={dates.start}
          onChange={(start) => onChange({ start })}
        />
      )}
      {single ? null : (
        <>
          <label className="pe-check">
            <input
              type="checkbox"
              checked={dates.current === true}
              onChange={(e) => onChange({ current: e.target.checked })}
            />
            Still ongoing
          </label>
          {dates.current ? (
            <WordInput label="Shown as" word={ongoing} onChange={onOngoing} />
          ) : null}
          <DateRow
            label="To"
            value={dates.end ?? ''}
            disabled={dates.current}
            onChange={(end) => onChange({ end })}
          />
        </>
      )}
      <button type="button" className="pe-primary" onClick={onClose}>
        Done
      </button>
    </div>
  );
}
