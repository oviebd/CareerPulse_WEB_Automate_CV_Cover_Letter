import type { CVData } from '@/src/types/cv.types';

/**
 * Details of jobs, projects and certificates that the profile columns and the form
 * have no field for. They are saved in `cv_extra.entryExtra`, by section and entry id.
 */

const FIELDS = {
  experience: { technologies: 'list', remote: 'flag', numbered: 'flag' },
  projects: { role: 'text', bullets: 'list', numbered: 'flag' },
  certifications: { credentialId: 'text' },
} as const;

type Section = keyof typeof FIELDS;
type Kind = 'text' | 'list' | 'flag';
type Entry = { id: string } & Record<string, unknown>;

export type EntryExtra = Record<string, Record<string, unknown>>;

const SECTIONS = Object.keys(FIELDS) as Section[];

/** The value when it is filled and of the right kind, else undefined. */
function filled(value: unknown, kind: Kind): unknown {
  if (kind === 'flag') return value === true || undefined;
  if (kind === 'text') return typeof value === 'string' && value.trim() ? value : undefined;
  if (!Array.isArray(value)) return undefined;
  const list = value.filter((v): v is string => typeof v === 'string');
  return list.some((v) => v.trim()) ? list : undefined;
}

function extrasOf(section: Section, entry: Record<string, unknown> | undefined): Record<string, unknown> {
  const fields = Object.entries(FIELDS[section] as Record<string, Kind>)
    .map(([key, kind]) => [key, filled(entry?.[key], kind)] as const)
    .filter(([, value]) => value !== undefined);
  return Object.fromEntries(fields);
}

const entriesOf = (cv: CVData, section: Section) => (cv[section] ?? []) as unknown as Entry[];

export function collectEntryExtra(cv: CVData): EntryExtra | undefined {
  const out: EntryExtra = {};
  for (const section of SECTIONS) {
    for (const entry of entriesOf(cv, section)) {
      const extra = extrasOf(section, entry);
      if (entry.id && Object.keys(extra).length) out[`${section}:${entry.id}`] = extra;
    }
  }
  return Object.keys(out).length ? out : undefined;
}

/** Puts the saved details back, without replacing anything the entry already has. */
export function applyEntryExtra(cv: CVData, raw: unknown): CVData {
  if (!raw || typeof raw !== 'object') return cv;
  const saved = raw as EntryExtra;
  const out = { ...cv } as Record<string, unknown>;
  for (const section of SECTIONS) {
    out[section] = entriesOf(cv, section).map((entry) => ({
      ...entry,
      ...extrasOf(section, saved[`${section}:${entry.id}`]),
      ...extrasOf(section, entry),
    }));
  }
  return out as unknown as CVData;
}

/** Keeps those details when the form hands back an entry without them. */
export function carryEntryExtra(prev: CVData, next: CVData): CVData {
  return applyEntryExtra(next, collectEntryExtra(prev));
}
