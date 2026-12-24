import type { CVData } from '@/src/types/cv.types';

/**
 * The words a template prints by itself: section headings, "GPA:", "Present",
 * the text of links. People can type over them on the CV page; what they typed is
 * kept in `CVData.labels`, and everything else follows the template.
 * The keys are the ones used by lab() in sections.js.
 */

const KEY = /^[\w-]{1,140}$/;
const MAX_LABELS = 400;
const MAX_LENGTH = 400;

const SECTION_KEYS = new Set([
  'summary', 'experience', 'education', 'skills', 'projects', 'publications', 'research',
  'certifications', 'awards', 'volunteer', 'languages', 'interests', 'references', 'custom',
  'contact', 'info',
]);

export function parseLabels(raw: unknown): Record<string, string> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const entries = Object.entries(raw)
    .filter((e): e is [string, string] => KEY.test(e[0]) && typeof e[1] === 'string')
    .slice(0, MAX_LABELS)
    .map(([key, text]) => [key, text.slice(0, MAX_LENGTH)]);
  return entries.length ? Object.fromEntries(entries) : undefined;
}

/** "labels.gpa" -> "gpa"; null for any other path. */
export function labelKeyOf(path: string): string | null {
  const key = path.startsWith('labels.') ? path.slice(7) : '';
  return KEY.test(key) ? key : null;
}

export const isHeadingKey = (key: string) => SECTION_KEYS.has(key);
export const isLinkKey = (key: string) => key.startsWith('link-');

/** A small label. People can empty it, and then it is left out. */
export function labelText(cv: CVData, key: string, fallback: string): string {
  return cv.labels?.[key] ?? fallback;
}

/** A heading or the text of a link: when it is empty the template's own comes back. */
export function headingText(cv: CVData, key: string, fallback: string): string {
  const own = cv.labels?.[key];
  return own?.trim() ? own : fallback;
}

/** "GPA: 3.8", or just "3.8" when the label was emptied. */
export function withLabel(cv: CVData, key: string, fallback: string, value: string): string {
  return [labelText(cv, key, fallback), value].filter(Boolean).join(' ');
}

/** Undefined takes the user's wording away. */
export function setLabel(cv: CVData, key: string, text: string | undefined): CVData {
  if (cv.labels?.[key] === text) return cv;
  const labels = { ...cv.labels };
  if (text === undefined) delete labels[key];
  else labels[key] = text;
  return { ...cv, labels: Object.keys(labels).length ? labels : undefined };
}

export function hasOwnWording(cv: CVData): boolean {
  return Object.keys(cv.labels ?? {}).some((key) => !isLinkKey(key));
}

/** Back to the template's words; the text of links stays. */
export function resetWording(cv: CVData): CVData {
  const links = Object.entries(cv.labels ?? {}).filter(([key]) => isLinkKey(key));
  return { ...cv, labels: links.length ? Object.fromEntries(links) : undefined };
}
