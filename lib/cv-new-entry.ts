import type { CVData } from '@/types';
import { generateId } from '@/lib/utils';
import { readCvText } from '@/lib/cv-on-page-edit';
import { splitBulletText } from '@/lib/cv-bullets';
import { setValueAt, valueAt } from '@/lib/cv-value';

/**
 * Adding entries on the CV page. A new entry is saved blank; only the live preview
 * shows what to type where ("Job title"), and only until something is typed.
 */

/** Marks a hint in the preview data. Private-use characters, read by ed() in sections.js. */
const hintText = (hint: string) => `\ue003${hint}\ue004`;

const BULLET_HINT = 'Type a bullet point, then press Enter';

/** Fields a new entry shows, per list. The first one is where the cursor goes. */
const ENTRY_HINTS: Record<string, Record<string, string>> = {
  experience: { role: 'Job title', company: 'Company', location: 'Place', 'bullets.0': BULLET_HINT },
  education: { institution: 'School or university', degree: 'Degree', field: 'Subject' },
  projects: { name: 'Project name', description: 'What it is and what you did' },
  publications: { title: 'Title', 'authors.0': 'Authors', journal: 'Journal or conference', year: 'Year' },
  research: { title: 'Research topic', role: 'Role', institution: 'Institution', description: 'What you studied and found' },
  certifications: { name: 'Certificate name', issuer: 'Issued by' },
  awards: { title: 'Award', issuer: 'Given by', description: 'What it was for' },
  volunteer: { organization: 'Organisation', role: 'Role', description: 'What you did' },
  languages: { name: 'Language' },
  references: { name: 'Full name', role: 'Job title', company: 'Company', email: 'Email', phone: 'Phone' },
  custom: { title: 'Section title', 'items.0.heading': 'Heading', 'items.0.description': 'Description' },
};

const TEXT_HINTS: [RegExp, string][] = [
  [/^summary$/, 'Two or three sentences about you and the work you want'],
  [/^postalAddress$/, 'Your address'],
  [/^personal\.fullName$/, 'Your name'],
  [/^personal\.title$/, 'Your job title'],
  [/^personal\.email$/, 'Email'],
  [/^skills\.\d+\.items\.\d+\.name$/, 'Skill'],
  [/^interests\.\d+$/, 'Interest'],
  [/\.bullets\.\d+$/, BULLET_HINT],
];

function hintsAt(draft: string): [path: string, hint: string][] {
  const text = TEXT_HINTS.find(([pattern]) => pattern.test(draft));
  if (text) return [[draft, text[1]]];
  const entry = /^([a-z]+)\.\d+$/.exec(draft);
  if (entry) return Object.entries(ENTRY_HINTS[entry[1]] ?? {}).map(([key, hint]) => [`${draft}.${key}`, hint]);
  const owner = detailOwnerOf(draft);
  const key = owner === null ? '' : draft.slice(owner.length + 1);
  const detail = owner === null ? undefined : detailsOf(owner).find((d) => sameField(d.key, key));
  return detail ? [[draft, detail.label]] : [];
}

/** The CV with hints in the blank fields of the entry or text at `draft`. For the live preview only. */
export function withHints(cv: CVData, draft: string | undefined): CVData {
  let out = cv;
  // A CV without a name would otherwise have nothing to click at the top.
  for (const [path, hint] of [...hintsAt('personal.fullName'), ...(draft ? hintsAt(draft) : [])]) {
    if (readCvText(out, path)?.trim() === '') out = setValueAt(out, path, hintText(hint));
  }
  return out;
}

// ── New entries ─────────────────────────────────────────────────────────────

const NEW_ENTRY = {
  experience: () => ({
    id: generateId(), company: '', role: '', type: 'full-time', location: '', remote: false,
    startDate: '', endDate: '', current: false, bullets: [''], technologies: [],
  }),
  education: () => ({
    id: generateId(), institution: '', degree: '', field: '', startDate: '', endDate: '', current: false,
  }),
  projects: () => ({
    id: generateId(), name: '', role: '', description: '', bullets: [], technologies: [], links: [], featured: false,
  }),
  publications: () => ({
    id: generateId(), title: '', authors: [''], journal: '', year: '', type: 'journal', status: 'published',
  }),
  research: () => ({
    id: generateId(), title: '', institution: '', role: '', startDate: '', endDate: '', description: '',
  }),
  certifications: () => ({ id: generateId(), name: '', issuer: '', date: '' }),
  awards: () => ({ id: generateId(), title: '', issuer: '', date: '', description: '' }),
  volunteer: () => ({
    id: generateId(), organization: '', role: '', startDate: '', endDate: '', description: '',
  }),
  languages: () => ({ name: '', proficiency: 'intermediate' }),
  references: () => ({ name: '', role: '', company: '', email: '', phone: '', relationship: '' }),
  custom: () => ({ id: generateId(), title: '', items: [{ heading: '', description: '', bullets: [] }] }),
  interests: () => '',
} as const satisfies Record<string, () => unknown>;

export type EntryList = keyof typeof NEW_ENTRY;
export type AddableSection = EntryList | 'skills' | 'summary' | 'address';

export interface AddedEntry {
  cv: CVData;
  /** Entry or text that is new; also what `withHints` takes. */
  path: string;
}

function isBlank(value: unknown): boolean {
  if (typeof value === 'string') return value.trim() === '';
  if (Array.isArray(value)) return value.every(isBlank);
  if (typeof value !== 'object' || value === null) return true;
  return Object.entries(value).every(
    ([key, v]) => ['id', 'type', 'status', 'proficiency', 'rating', 'displayOrder'].includes(key) || isBlank(v)
  );
}

/** Adds an entry to a section, after `after` when given. An entry that is still blank is used first. */
export function addEntry(cv: CVData, section: AddableSection, after?: number): AddedEntry {
  if (section === 'summary') return { cv, path: 'summary' };
  if (section === 'address') return { cv: { ...cv, postalAddress: cv.postalAddress ?? '' }, path: 'postalAddress' };
  if (section === 'skills') return addSkill(cv, after ?? Math.max(0, cv.skills.length - 1));
  const list = cv[section] as unknown[];
  const blank = list.findIndex(isBlank);
  const at = blank >= 0 ? blank : after === undefined ? list.length : after + 1;
  const next = [...list];
  next.splice(at, blank >= 0 ? 1 : 0, NEW_ENTRY[section]());
  return { cv: { ...cv, [section]: next }, path: `${section}.${at}` };
}

export function addSkill(cv: CVData, group: number, after?: number): AddedEntry {
  const skills = cv.skills.length
    ? cv.skills
    : [{ id: generateId(), category: '', items: [], displayOrder: 0 }];
  const { items } = skills[group];
  const blank = items.findIndex((it) => !it.name.trim());
  const at = blank >= 0 ? blank : after === undefined ? items.length : after + 1;
  const next = [...items];
  if (blank < 0) next.splice(at, 0, { id: generateId(), name: '', rating: 3 });
  return {
    cv: { ...cv, skills: skills.map((g, i) => (i === group ? { ...g, items: next } : g)) },
    path: `skills.${group}.items.${at}.name`,
  };
}

/** Puts a bullet right below the one at `afterPath`. */
export function insertBullet(cv: CVData, afterPath: string, text: string): AddedEntry {
  const keys = afterPath.split('.');
  const at = Number(keys.pop()) + 1;
  const insert = (node: unknown, depth: number): unknown => {
    if (depth === keys.length) {
      const list = node as string[];
      return [...list.slice(0, at), text, ...list.slice(at)];
    }
    if (Array.isArray(node)) {
      return node.map((v, i) => (String(i) === keys[depth] ? insert(v, depth + 1) : v));
    }
    const record = node as Record<string, unknown>;
    return { ...record, [keys[depth]]: insert(record[keys[depth]], depth + 1) };
  };
  return { cv: insert(cv, 0) as CVData, path: `${keys.join('.')}.${at}` };
}

/** Adds a blank bullet at the end of an entry ("experience.0"), or uses a blank one that is there. */
export function appendBullet(cv: CVData, owner: string): AddedEntry {
  const entry = owner
    .split('.')
    .reduce<unknown>((n, key) => (n as Record<string, unknown> | undefined)?.[key], cv) as
    | { bullets?: string[] }
    | undefined;
  const bullets = entry?.bullets ?? [];
  const blank = bullets.findIndex((b) => !b.trim());
  if (blank >= 0) return { cv, path: `${owner}.bullets.${blank}` };
  const withList = entry?.bullets ? cv : setValueAt(cv, `${owner}.bullets`, []);
  return insertBullet(withList, `${owner}.bullets.${bullets.length - 1}`, '');
}

/** Puts a blank item below the one at `afterPath`, in a list such as technologies. */
export function addListItem(cv: CVData, afterPath: string): AddedEntry {
  return insertBullet(cv, afterPath, '');
}

/**
 * Text pasted into one bullet is printed as several. Before one of those can be
 * edited, each becomes a bullet of its own. `nth` counts the bullets on the page.
 */
export function splitPastedBullets(cv: CVData, list: string, nth: number): AddedEntry {
  const bullets = (valueAt(cv, list) as string[] | undefined) ?? [];
  const next = bullets.flatMap((b) => (b.trim() ? splitBulletText(b) : [b]));
  const filled = next.flatMap((b, i) => (b.trim() ? [i] : []));
  return { cv: setValueAt(cv, list, next), path: `${list}.${filled[nth] ?? 0}` };
}

// ── Details an entry doesn't have yet ───────────────────────────────────────

export interface EntryDetail {
  /** Field within the entry, e.g. "location" or "technologies.0". */
  key: string;
  label: string;
  kind: 'text' | 'dates' | 'link';
}

const text = (key: string, label: string): EntryDetail => ({ key, label, kind: 'text' });
const LINK: EntryDetail = { key: 'link', label: 'Link', kind: 'link' };

const DETAILS: Record<string, EntryDetail[]> = {
  personal: [
    text('title', 'Job title'), text('email', 'Email'), text('phone', 'Phone'), text('location', 'Location'),
    text('nationality', 'Nationality'), { key: 'dateOfBirth', label: 'Date of birth', kind: 'dates' }, LINK,
  ],
  experience: [
    text('role', 'Job title'), text('company', 'Company'), text('location', 'Place'), text('technologies.0', 'Technologies'),
  ],
  education: [
    text('degree', 'Degree'), text('field', 'Subject'), text('gpa', 'GPA'), text('thesis', 'Thesis'),
    text('advisor', 'Advisor'), text('coursework.0', 'Coursework'), text('honors.0', 'Honours'),
  ],
  skills: [text('category', 'Group name')],
  projects: [
    text('role', 'Role'), text('description', 'Description'), text('technologies.0', 'Technologies'), LINK,
  ],
  publications: [
    text('authors.0', 'Authors'), text('year', 'Year'), text('journal', 'Journal or conference'),
    text('volume', 'Volume'), text('issue', 'Issue'), text('pages', 'Pages'), text('doi', 'DOI'), LINK,
  ],
  research: [
    text('role', 'Role'), text('institution', 'Institution'), text('description', 'Description'), text('funding', 'Funding'),
  ],
  certifications: [
    text('issuer', 'Issued by'), text('credentialId', 'Certificate number'),
    { key: 'expiry', label: 'Valid until', kind: 'dates' }, LINK,
  ],
  awards: [text('issuer', 'Given by'), text('description', 'Description')],
  volunteer: [text('role', 'Role'), text('description', 'Description')],
  references: [
    text('role', 'Job title'), text('company', 'Company'), text('email', 'Email'), text('phone', 'Phone'),
    text('relationship', 'Relationship'),
  ],
  custom: [text('subheading', 'Subheading'), text('description', 'Description')],
};

/** Shown only on templates with full education details. */
const ACADEMIC = ['thesis', 'advisor', 'coursework.0', 'honors.0'];
/** Shown only on Europass. */
const BIRTH = ['nationality', 'dateOfBirth'];

function sameField(a: string, b: string): boolean {
  return a.replace(/\.\d+$/, '') === b.replace(/\.\d+$/, '');
}

function detailsOf(owner: string): EntryDetail[] {
  return DETAILS[owner.split('.')[0]] ?? [];
}

/** The entry that details belong to: "projects.0.links.1" -> "projects.0". */
export function detailOwnerOf(path: string): string | null {
  return (
    /^(?:personal|custom\.\d+\.items\.\d+|(?:experience|education|skills|projects|publications|research|certifications|awards|volunteer|references)\.\d+)(?=\.|$)/.exec(
      path
    )?.[0] ?? null
  );
}

/** What can still be added to an entry. */
export function missingDetails(cv: CVData, owner: string, opts: { academic: boolean; birth: boolean }): EntryDetail[] {
  const entry = valueAt(cv, owner) as Record<string, unknown> | undefined;
  if (!entry) return [];
  return detailsOf(owner).filter(({ key, kind }) => {
    if (kind === 'link') {
      // A publication with a DOI prints that instead of a link.
      return owner === 'personal' || owner.startsWith('projects.') || (!entry.url && !entry.doi);
    }
    if (ACADEMIC.includes(key) && !opts.academic) return false;
    if (BIRTH.includes(key) && !opts.birth) return false;
    return isBlank(entry[key.split('.')[0]]);
  });
}

/** Makes a missing text detail ready to be typed in on the page. */
export function addDetail(cv: CVData, owner: string, key: string): AddedEntry {
  return { cv: setValueAt(cv, `${owner}.${key}`, ''), path: `${owner}.${key}` };
}

export function addSkillGroup(cv: CVData): AddedEntry {
  const group = { id: generateId(), category: '', items: [{ id: generateId(), name: '', rating: 3 as const }], displayOrder: cv.skills.length };
  return { cv: { ...cv, skills: [...cv.skills, group] }, path: `skills.${cv.skills.length}.items.0.name` };
}

// ── Removing ────────────────────────────────────────────────────────────────

/** The list item a path belongs to: a bullet, skill, language or interest first, else the whole entry. */
export function itemPathOf(path: string): string | null {
  const m =
    /^(?:.*\.(?:bullets|technologies|coursework|honors|authors)\.\d+|skills\.\d+\.items\.\d+|custom\.\d+\.items\.\d+|(?:experience|education|projects|publications|research|certifications|awards|volunteer|languages|references|interests)\.\d+)/.exec(
      path
    );
  return m ? m[0] : null;
}

/** Removes the list item at `path` ("experience.0.bullets.2"). A group or section left empty goes too. */
export function removeItem(cv: CVData, path: string): CVData {
  const keys = path.split('.');
  const index = Number(keys.pop());
  const drop = (node: unknown, depth: number): unknown => {
    if (depth === keys.length) return (node as unknown[]).filter((_, i) => i !== index);
    const key = keys[depth];
    if (Array.isArray(node)) return node.map((v, i) => (String(i) === key ? drop(v, depth + 1) : v));
    const record = node as Record<string, unknown>;
    return { ...record, [key]: drop(record[key], depth + 1) };
  };
  const next = drop(cv, 0) as CVData;
  if (keys[0] === 'skills') return { ...next, skills: next.skills.filter((g) => g.items.length > 0) };
  if (keys[0] === 'custom') return { ...next, custom: next.custom.filter((c) => c.items.length > 0) };
  return next;
}

/** Drops the entry at `draft` if nothing was typed in it. */
export function dropBlankDraft(cv: CVData, draft: string): CVData {
  const item = itemPathOf(draft) ?? (/^custom\.\d+$/.test(draft) ? draft : null);
  if (!item) return cv;
  const value = item
    .split('.')
    .reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], cv);
  return value !== undefined && isBlank(value) ? removeItem(cv, item) : cv;
}

/** Where a path points after the item at `removed` was taken out; null when it was part of it. */
export function pathAfterRemoval(path: string, removed: string): string | null {
  if (path === removed || path.startsWith(`${removed}.`)) return null;
  const at = removed.lastIndexOf('.');
  const list = removed.slice(0, at + 1);
  if (!path.startsWith(list)) return path;
  const [index, ...rest] = path.slice(list.length).split('.');
  return Number(index) > Number(removed.slice(at + 1))
    ? [list + (Number(index) - 1), ...rest].join('.')
    : path;
}
