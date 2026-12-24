import type { CVData } from '@/src/types/cv.types';
import { setValueAt, valueAt } from '@/lib/cv-value';

/** Parts of the CV page that are picked from a list instead of typed: levels and publication status. */

export interface PageChoice {
  title: string;
  value: string;
  options: { value: string; label: string }[];
  /** Label (lib/cv-labels.ts) that holds the word printed for the current value. */
  wordKey?: string;
}

const option = ([value, label]: readonly [string, string]) => ({ value, label });

/** Same words as in sections.js. */
const RATINGS = [
  ['1', 'Beginner'],
  ['2', 'Basic'],
  ['3', 'Intermediate'],
  ['4', 'Advanced'],
  ['5', 'Professional'],
] as const;

const PROFICIENCY = [
  ['basic', 'Basic'],
  ['intermediate', 'Intermediate'],
  ['advanced', 'Advanced'],
  ['fluent', 'Fluent'],
  ['native', 'Native'],
] as const;

const CEFR = [
  ['', 'Not shown'],
  ...['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((l) => [l, l] as const),
  ['Native', 'Native'],
] as const;

const STATUS = [
  ['published', 'Published'],
  ['in-press', 'In press'],
  ['under-review', 'Under review'],
] as const;

const CEFR_TITLES: Record<string, string> = {
  listening: 'Listening',
  reading: 'Reading',
  spoken: 'Speaking',
  writing: 'Writing',
};

export function choiceAt(cv: CVData, path: string): PageChoice | null {
  const value = valueAt(cv, path);
  if (/^skills\.\d+\.items\.\d+\.rating$/.test(path) && valueAt(cv, path.replace(/\.rating$/, ''))) {
    const rating = String(value ?? 3);
    return { title: 'Skill level', value: rating, options: RATINGS.map(option), wordKey: `rating-${rating}` };
  }
  if (/^languages\.\d+\.proficiency$/.test(path) && valueAt(cv, path.replace(/\.proficiency$/, ''))) {
    const level = String(value ?? '');
    return { title: 'Language level', value: level, options: PROFICIENCY.map(option), wordKey: `level-${level}` };
  }
  const cefr = /^languages\.\d+\.cefr\.(listening|reading|spoken|writing)$/.exec(path);
  if (cefr) {
    return { title: CEFR_TITLES[cefr[1]], value: String(value ?? ''), options: CEFR.map(option) };
  }
  if (/^publications\.\d+\.status$/.test(path) && valueAt(cv, path.replace(/\.status$/, ''))) {
    const status = String(value ?? 'published');
    return {
      title: 'Status',
      value: status,
      options: STATUS.map(option),
      wordKey: status === 'published' ? undefined : `status-${status}`,
    };
  }
  return null;
}

export function setChoice(cv: CVData, path: string, value: string): CVData {
  const choice = choiceAt(cv, path);
  if (!choice || choice.value === value || !choice.options.some((o) => o.value === value)) return cv;
  if (path.endsWith('.rating')) return setValueAt(cv, path, Number(value));
  return setValueAt(cv, path, value || undefined);
}
