import type { CVData } from '@/types';
import { splitBulletText } from '@/lib/cv-bullets';
import { isHeadingKey, isLinkKey, labelKeyOf, setLabel } from '@/lib/cv-labels';

/**
 * Editing CV text by clicking it in the live preview. sections.js marks each
 * editable text with its path in the CV data, e.g. "experience.0.bullets.2".
 */

type Container = Record<string, unknown> | unknown[];

const SAFE_PATH = /^[A-Za-z]+(\.[A-Za-z]+|\.\d+)*$/;

function child(node: unknown, key: string): unknown {
  if (typeof node !== 'object' || node === null || !Object.prototype.hasOwnProperty.call(node, key)) {
    return undefined;
  }
  return (node as Record<string, unknown>)[key];
}

/** Whitespace as the browser shows it, for comparing text on the page with the data. */
function collapse(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** The saved text at `path`, or null when nothing is there (any more). */
export function readCvText(cv: CVData, path: string): string | null {
  const label = labelKeyOf(path);
  if (label) return cv.labels?.[label] ?? null;
  if (!SAFE_PATH.test(path)) return null;
  const value = path.split('.').reduce<unknown>(child, cv);
  return typeof value === 'string' ? value : null;
}

/**
 * True when `shown` is what the CV data holds at `path`. False means the page is
 * out of date (an entry was moved or deleted), so an edit could hit the wrong field.
 */
export function pageTextIsCurrent(cv: CVData, path: string, shown: string): boolean {
  const saved = readCvText(cv, path);
  // The template's own wording, which nobody changed yet.
  if (labelKeyOf(path) && !saved?.trim()) return true;
  if (saved === null) return false;
  const text = collapse(shown);
  if (collapse(saved) === text) return true;
  // A section without a title is called "Additional".
  if (/^custom\.\d+\.title$/.test(path) && !saved.trim()) return true;
  if (/^skills\.\d+\.category$/.test(path)) return collapse(skillCategoryLabel(saved)) === text;
  // The dot between the parts of a publication is not doubled.
  if (/^publications\./.test(path)) return collapse(saved).replace(/\.$/, '') === text;
  // Bullets are shown without a typed or pasted bullet sign.
  return path.includes('.bullets.') && collapse(splitBulletText(saved).join('\n')) === text;
}

/** "soft-skills" -> "Soft Skills". Same as skillCatLabel() in sections.js. */
function skillCategoryLabel(category: string): string {
  if (/[A-Z]/.test(category)) return category;
  return category
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/** A copy of `cv` with new text at `path`; `cv` itself when there is no text there to replace. */
export function writeCvText(cv: CVData, path: string, text: string): CVData {
  const label = labelKeyOf(path);
  if (label) return setLabel(cv, label, text);
  const saved = readCvText(cv, path);
  if (saved === null || saved === text) return cv;
  const keys = path.split('.');
  const write = (node: Container, depth: number): Container => {
    const key = keys[depth];
    const next =
      depth === keys.length - 1 ? text : write(child(node, key) as Container, depth + 1);
    if (Array.isArray(node)) return node.map((item, i) => (String(i) === key ? next : item));
    return { ...node, [key]: next };
  };
  return write(cv as unknown as Container, 0) as unknown as CVData;
}

/** Text typed or pasted on the page, as it should be saved. */
export function cleanPageText(raw: string, multiline: boolean): string {
  const text = raw.replace(/\u00a0/g, ' ').replace(/\r\n?/g, '\n');
  return multiline ? text.replace(/[ \t]+$/gm, '').trim() : collapse(text);
}

const FIELD_LABELS: Record<string, string> = {
  fullName: 'Full name',
  email: 'Email',
  phone: 'Phone',
  location: 'Location',
  postalAddress: 'Address',
  summary: 'Summary',
  company: 'Company',
  role: 'Role',
  bullets: 'Bullet point',
  technologies: 'Technology',
  institution: 'Institution',
  degree: 'Degree',
  field: 'Field of study',
  gpa: 'GPA',
  thesis: 'Thesis',
  advisor: 'Advisor',
  coursework: 'Coursework',
  honors: 'Honour',
  category: 'Skill category',
  name: 'Name',
  description: 'Description',
  title: 'Title',
  journal: 'Journal',
  funding: 'Funding',
  issuer: 'Issuer',
  credentialId: 'Credential ID',
  organization: 'Organisation',
  interests: 'Interest',
  relationship: 'Relationship',
  heading: 'Heading',
  subheading: 'Subheading',
  authors: 'Author',
  year: 'Year',
  volume: 'Volume',
  issue: 'Issue',
  pages: 'Pages',
  doi: 'DOI',
  nationality: 'Nationality',
  label: 'Link name',
};

/** Name of a field for screen readers. */
export function pageFieldLabel(path: string): string {
  const label = labelKeyOf(path);
  if (label) return isLinkKey(label) ? 'Link' : isHeadingKey(label) ? 'Heading' : 'Label';
  if (path === 'personal.title') return 'Professional title';
  if (/^skills\.\d+\.items\./.test(path)) return 'Skill';
  if (/^languages\./.test(path)) return 'Language';
  const key = path.split('.').filter((k) => !/^\d+$/.test(k)).pop() ?? '';
  return FIELD_LABELS[key] ?? 'Text';
}
