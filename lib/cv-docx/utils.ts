import { TEMPLATE_CONFIGS } from '@/src/config/templateConfig';
import { labelText } from '@/lib/cv-labels';
import { plainText, splitStyledText } from '@/lib/cv-text-format';
import type { CVData, TemplateId } from '@/src/types/cv.types';

/** Strip # from hex for docx TextRun color fields. */
export function hexColor(raw: string | undefined, fallback: string): string {
  const v = (raw ?? fallback).replace(/^#/, '').trim();
  return /^[0-9A-Fa-f]{6}$/.test(v) ? v.toUpperCase() : fallback.replace(/^#/, '');
}

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/** Same "Jan 2024" formatting as formatYm() in sections.js; free text is kept as typed. */
export function formatYm(ym: string | undefined): string {
  const s = (ym ?? '').trim();
  const m = s.match(/^(\d{4})-(0?[1-9]|1[0-2])(?:$|[-T])/);
  return m ? `${MONTHS[Number(m[2]) - 1]} ${m[1]}` : s;
}

export function dateRange(
  start: string | undefined,
  end: string | undefined,
  current: boolean | undefined,
  cv: CVData
): string {
  const a = formatYm(start);
  const b = current ? labelText(cv, 'present', 'Present') : formatYm(end);
  if (a && b) return `${a} – ${b}`;
  return a || b || '';
}

export function splitFullName(full: string): { first: string; last: string } {
  const name = (full ?? '').trim();
  const m = /^(\S+)(\s+)\S/.exec(plainText(name));
  if (!m) return { first: name, last: '' };
  return {
    first: splitStyledText(name, m[1].length)[0],
    last: splitStyledText(name, m[1].length + m[2].length)[1],
  };
}

export function nameInitial(full: string): string {
  const t = plainText(full ?? '').trim();
  return t ? t.charAt(0).toUpperCase() : '?';
}

/** The 5 colorful templates with their own buildXxx() layout in
 * layouts/premium/index.ts. modern/academic/technical/creative are NOT
 * premium here — they use two-column-standard.ts or single-column.ts,
 * and were previously misrouted into this set's amber-strike fallback. */
const PREMIUM_IDS = new Set([
  'amber-strike',
  'midnight-pro',
  'golden-hour',
  'ocean-slate',
  'violet-edge',
]);

export function isPremiumTemplate(id: TemplateId): boolean {
  return PREMIUM_IDS.has(id);
}

export function sectionTitleFor(key: string, templateId: TemplateId): string {
  const cfg = TEMPLATE_CONFIGS[templateId];
  const overrides = cfg?.labelOverrides ?? {};
  const defaults: Record<string, string> = {
    summary: 'Summary',
    experience: 'Experience',
    education: 'Education',
    skills: 'Skills',
    projects: 'Projects',
    publications: 'Publications',
    research: 'Research',
    certifications: 'Certifications',
    awards: 'Awards',
    volunteer: 'Volunteer',
    languages: 'Languages',
    interests: 'Interests',
    references: 'References',
  };
  return overrides[key] ?? defaults[key] ?? key;
}
