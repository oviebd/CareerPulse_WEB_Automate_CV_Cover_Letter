import type { CVData } from '@/types';
import { setValueAt, valueAt } from '@/lib/cv-value';

/** Reading and changing the dates of an entry on the CV page, e.g. of "experience.0". */

export interface EntryDates {
  /** "YYYY-MM", "YYYY", '' or whatever was typed in the form. */
  start: string;
  /** Undefined for entries with a single date, such as a certificate. */
  end?: string;
  current?: boolean;
  /** A day of a month, such as a date of birth: "YYYY-MM-DD". */
  day?: boolean;
}

const RANGE = /^(experience|education|projects|research|volunteer)\.\d+$/;
const SINGLE = /^(?:(certifications|awards)\.\d+|custom\.\d+\.items\.\d+)$/;

/** Dates that are a field of their own. */
const FIELD = /^(?:certifications\.\d+\.expiry|personal\.dateOfBirth)$/;

/** The entry with dates that a text belongs to: "experience.0.role" -> "experience.0". */
export function datedEntryOf(path: string): string | null {
  const m =
    /^(?:(?:experience|education|projects|research|volunteer|certifications|awards)\.\d+|custom\.\d+\.items\.\d+)(?=\.|$)/.exec(
      path
    );
  return m ? m[0] : null;
}

function entryAt(cv: CVData, path: string): Record<string, unknown> | null {
  const node = valueAt(cv, path);
  return node && typeof node === 'object' ? (node as Record<string, unknown>) : null;
}

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export function readEntryDates(cv: CVData, path: string): EntryDates | null {
  if (FIELD.test(path)) {
    return { start: text(valueAt(cv, path)), day: path === 'personal.dateOfBirth' || undefined };
  }
  const entry = entryAt(cv, path);
  if (!entry) return null;
  if (SINGLE.test(path)) return { start: text(entry.date) };
  if (!RANGE.test(path)) return null;
  return { start: text(entry.startDate), end: text(entry.endDate), current: entry.current === true };
}

export function writeEntryDates(cv: CVData, path: string, change: Partial<EntryDates>): CVData {
  if (FIELD.test(path)) return change.start === undefined ? cv : setValueAt(cv, path, change.start);
  const entry = entryAt(cv, path);
  if (!entry) return cv;
  const fields: Record<string, unknown> = {};
  if (SINGLE.test(path)) {
    if (change.start !== undefined) fields.date = change.start;
  } else {
    if (change.start !== undefined) fields.startDate = change.start;
    if (change.end !== undefined) fields.endDate = change.end;
    if (change.current !== undefined) fields.current = change.current;
  }
  return setValueAt(cv, path, { ...entry, ...fields });
}

/** Month ("01".."12" or '') and year of a saved date; null for anything else, such as "Spring 2020". */
export function splitDate(value: string): { month: string; year: string } | null {
  if (!value) return { month: '', year: '' };
  const m = /^(\d{4})(?:-(0?[1-9]|1[0-2])(?:-\d{1,2})?)?$/.exec(value);
  return m ? { year: m[1], month: m[2] ? m[2].padStart(2, '0') : '' } : null;
}

export function joinDate(month: string, year: string): string {
  if (!year) return '';
  return month ? `${year}-${month}` : year;
}
