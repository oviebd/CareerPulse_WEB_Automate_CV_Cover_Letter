import type { CVData } from '@/types';
import type { CVFormTab } from '@/components/cv/CVFormFields';
import { TEMPLATE_CONFIGS } from '@/src/config/templateConfig';
import type { TemplateId } from '@/src/types/cv.types';
import { pageFieldLabel, readCvText } from '@/lib/cv-on-page-edit';
import {
  detailOwnerOf,
  itemPathOf,
  missingDetails,
  type EntryDetail,
  type EntryList,
} from '@/lib/cv-new-entry';
import { choiceAt } from '@/lib/cv-choices';
import { valueAt } from '@/lib/cv-value';
import { contactDetails } from '@/lib/cv-page-layout';
import { datedEntryOf, readEntryDates } from '@/lib/cv-entry-dates';

/** What is selected on the CV page. Paths are places in the CV data, as in cv-on-page-edit.ts. */
export type PageSelection =
  /** `link` is set for the words of a link: where that link is saved (see cv-links.ts). */
  | { kind: 'text'; tab: CVFormTab; path: string; link?: string }
  | { kind: 'contact'; tab: CVFormTab; key: string; path?: string; link?: string }
  | { kind: 'dates'; tab: CVFormTab; path: string }
  /** Something picked from a list, such as a skill level (see cv-choices.ts). */
  | { kind: 'choice'; tab: CVFormTab; path: string }
  /** A link that is about to be added to the header ("personal") or an entry ("projects.0"). */
  | { kind: 'newLink'; tab: CVFormTab; path: string }
  | { kind: 'photo'; tab: 'photo' }
  | { kind: 'section'; tab: CVFormTab };

/** One entry of each section, as it reads on a button: "+ Job", "Delete job". */
const ENTRY_LABELS: Record<EntryList, string> = {
  experience: 'Job',
  education: 'Education',
  projects: 'Project',
  publications: 'Publication',
  research: 'Research',
  certifications: 'Certificate',
  awards: 'Award',
  volunteer: 'Volunteering',
  languages: 'Language',
  references: 'Reference',
  custom: 'Section',
  interests: 'Interest',
};

export interface PageTools {
  label: string;
  /** The list of points of an entry; `filled` is false while it has none. */
  list?: { owner: string; numbered: boolean; filled: boolean };
  /** Adds a skill, or another entry of this section. */
  add?: { label: string; section: EntryList | 'skills' };
  /** Skills only: another group of them. */
  addGroup?: boolean;
  /** What the entry can still get, such as a location or a link. */
  details?: { owner: string; items: EntryDetail[] };
  remove?: { label: string; path: string };
  /** Entry that has no dates yet, so there is nothing on the page to click for them. */
  addDates?: string;
  canStyle: boolean;
  /** False for text that is a link already. */
  canLink: boolean;
  canRewrite: boolean;
}

/** The entry with bullets that a path belongs to: "projects.1.name" -> "projects.1". */
export function bulletOwnerOf(path: string): string | null {
  return /^(?:(?:experience|projects)\.\d+|custom\.\d+\.items\.\d+)(?=\.|$)/.exec(path)?.[0] ?? null;
}

export function isBulletPath(path: string): boolean {
  return /\.bullets\.\d+$/.test(path);
}

function isProse(path: string): boolean {
  return path === 'summary' || isBulletPath(path) || /\.description$/.test(path);
}

function addTool(tab: CVFormTab): PageTools['add'] {
  if (tab === 'skills') return { label: 'Skill', section: 'skills' };
  return tab in ENTRY_LABELS
    ? { label: ENTRY_LABELS[tab as EntryList], section: tab as EntryList }
    : undefined;
}

function removeTool(path: string): PageTools['remove'] {
  const item = itemPathOf(path);
  if (!item) return undefined;
  const entry = /^([a-z]+)\.\d+$/.exec(item);
  const single = ['languages', 'interests'];
  return {
    path: item,
    label:
      entry && !single.includes(entry[1])
        ? `Delete ${ENTRY_LABELS[entry[1] as EntryList].toLowerCase()}`
        : 'Delete',
  };
}

function needsDates(cv: CVData, path: string): string | undefined {
  const entry = datedEntryOf(path);
  const dates = entry ? readEntryDates(cv, entry) : null;
  return entry && dates && !dates.start && !dates.end && !dates.current ? entry : undefined;
}

function listTool(cv: CVData, path: string): PageTools['list'] {
  const owner = bulletOwnerOf(path);
  const entry = owner ? (valueAt(cv, owner) as { bullets?: string[]; numbered?: boolean } | undefined) : undefined;
  if (!owner || !entry) return undefined;
  return { owner, numbered: entry.numbered === true, filled: (entry.bullets ?? []).length > 0 };
}

function detailsTool(cv: CVData, path: string, templateId: TemplateId): PageTools['details'] {
  const owner = detailOwnerOf(path);
  const items = owner
    ? missingDetails(cv, owner, {
        academic: TEMPLATE_CONFIGS[templateId].educationDetail === 'academic',
        birth: templateId === 'europass',
      })
    : [];
  return owner && items.length ? { owner, items } : undefined;
}

/** Tools for the entry around a selection. */
function entryTools(cv: CVData, tab: CVFormTab, path: string, templateId: TemplateId) {
  return {
    list: listTool(cv, path),
    add: addTool(tab),
    addGroup: tab === 'skills' || undefined,
    details: detailsTool(cv, path, templateId),
    remove: removeTool(path),
  };
}

/** Which tools the bar above the page shows for a selection. */
export function toolsFor(cv: CVData, selection: PageSelection | null, templateId: TemplateId): PageTools {
  const none = { canStyle: false, canLink: false, canRewrite: false };
  if (!selection) return { label: 'Edit', ...none };
  switch (selection.kind) {
    case 'photo':
      return { label: 'Photo', ...none };
    case 'contact':
      return {
        label: contactDetails(cv).find((c) => c.key === selection.key)?.label ?? 'Contact detail',
        details: detailsTool(cv, 'personal', templateId),
        ...none,
        canStyle: Boolean(selection.path),
      };
    case 'section':
      return {
        label: 'Section',
        add: addTool(selection.tab),
        addGroup: selection.tab === 'skills' || undefined,
        details: selection.tab === 'header' ? detailsTool(cv, 'personal', templateId) : undefined,
        ...none,
      };
    case 'dates':
      return { label: 'Dates', ...entryTools(cv, selection.tab, selection.path, templateId), ...none };
    case 'choice':
      return {
        label: choiceAt(cv, selection.path)?.title ?? 'Level',
        ...entryTools(cv, selection.tab, selection.path, templateId),
        ...none,
      };
    case 'newLink':
      return { label: 'New link', ...none };
    case 'text':
      return {
        label: pageFieldLabel(selection.path),
        ...entryTools(
          cv,
          selection.tab,
          selection.tab === 'header' ? 'personal' : (selection.link ?? selection.path),
          templateId
        ),
        addDates: needsDates(cv, selection.link ?? selection.path),
        canStyle: true,
        canLink: !selection.link,
        canRewrite: isProse(selection.path) && Boolean(readCvText(cv, selection.path)?.trim()),
      };
  }
}
