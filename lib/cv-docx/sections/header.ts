import { AlignmentType, Paragraph } from 'docx';
import type { CVData } from '@/src/types/cv.types';
import type { DocxBlock, DocxTheme } from '../types';
import {
  centeredLine,
  run,
  subline,
} from '../primitives';
import { buildPhotoParagraph } from '../photo';
import { sortContacts } from '@/lib/cv-page-layout';
import { contactLines, linkRun } from './builders';
import { headingText } from '@/lib/cv-labels';
import { otherLinkLabelKey, profileLinkLabelKey } from '@/lib/cv-links';
import { labelToNamedPersonalLinkKey } from '@/lib/profile-links';
import { splitFullName } from '../utils';

/** Standard centered header for single-column templates. */
export async function buildStandardHeader(
  cvData: CVData,
  theme: DocxTheme
): Promise<DocxBlock[]> {
  const out: DocxBlock[] = [];
  // Once people align the contact details, the name goes where the PDF has it.
  const align = theme.contactAlign && (theme.templateId === 'high-school' ? 'center' : 'left');
  if (theme.showPhoto && cvData.personal.photo) {
    const photo = await buildPhotoParagraph(cvData, theme);
    if (photo) out.push(photo);
  }
  const fullName = cvData.personal.fullName?.trim();
  if (fullName) {
    out.push(
      centeredLine(theme, fullName, {
        bold: true,
        size: 40,
        color: theme.nameAccent ?? theme.headingColor,
        font: theme.headingFont,
        after: 40,
        align,
      })
    );
  }
  const title = cvData.personal.title?.trim();
  if (title) {
    out.push(
      centeredLine(theme, title, {
        size: 24,
        color: theme.mutedColor,
        after: 60,
        align,
      })
    );
  }
  for (const line of contactLines(theme, cvData)) {
    out.push(
      typeof line === 'string'
        ? centeredLine(theme, line, { size: 19, align: theme.contactAlign })
        : centeredLine(theme, line, { after: 120, align: theme.contactAlign })
    );
  }
  return out;
}

/** Left-aligned header with optional photo row (modern two-column). */
export async function buildMainColumnHeader(
  cvData: CVData,
  theme: DocxTheme
): Promise<DocxBlock[]> {
  const out: DocxBlock[] = [];
  const fullName = cvData.personal.fullName?.trim();
  if (fullName) {
    out.push(
      new Paragraph({
        spacing: { after: 40 },
        children: [
          ...run(theme, fullName, {
            bold: true,
            size: 36,
            color: theme.accent,
            font: theme.headingFont,
          }),
        ],
      })
    );
  }
  const title = cvData.personal.title?.trim();
  if (title) out.push(subline(theme, title));
  for (const line of contactLines(theme, cvData)) {
    out.push(subline(theme, line, undefined, { align: theme.contactAlign }));
  }
  return out;
}

/** Premium amber split name header. */
export function buildAmberMainHeader(
  cvData: CVData,
  theme: DocxTheme
): DocxBlock[] {
  const { first, last } = splitFullName(cvData.personal.fullName ?? '');
  const out: DocxBlock[] = [];
  if (first || last) {
    out.push(
      new Paragraph({
        spacing: { after: 40 },
        children: [
          ...run(theme, first, {
            bold: true,
            size: 44,
            color: theme.accent,
          }),
          ...run(theme, last ? ` ${last}` : '', {
            bold: true,
            size: 44,
            color: theme.bodyColor,
          }),
        ],
      })
    );
  }
  const title = cvData.personal.title?.trim();
  if (title) out.push(subline(theme, title));
  return out;
}

/** Sidebar contact block for premium / two-column sidebars. */
export function buildSidebarContact(
  cvData: CVData,
  theme: DocxTheme,
  label = 'Contact'
): DocxBlock[] {
  const out: DocxBlock[] = [];
  out.push(
    new Paragraph({
      spacing: { before: 80, after: 60 },
      children: [
        ...run(theme, headingText(cvData, 'contact', label), {
          bold: true,
          size: 18,
          color: theme.accent,
          upperCase: true,
        }),
      ],
    })
  );
  const p = cvData.personal;
  const l = p.links ?? {};
  const text = (value: string) =>
    new Paragraph({ children: [...run(theme, value, { size: 18, color: theme.sidebarText })] });
  const link = (url: string, words: string) =>
    new Paragraph({ children: [linkRun(theme, cvData, words, url, { size: 16, color: theme.sidebarText })] });
  const rows: { key: string; block: Paragraph }[] = [];
  for (const key of ['email', 'phone', 'location'] as const) {
    if (p[key]) rows.push({ key, block: text(p[key]) });
  }
  for (const key of ['linkedin', 'github', 'portfolio', 'website'] as const) {
    const url = l[key];
    if (url) rows.push({ key, block: link(url, profileLinkLabelKey(key)) });
  }
  (l.other ?? []).forEach((item, i) => {
    const url = item.url?.trim();
    if (!url || labelToNamedPersonalLinkKey(item.label)) return;
    rows.push({ key: `other.${item.id}`, block: link(url, otherLinkLabelKey(item.id, i)) });
  });
  out.push(...sortContacts(rows, cvData.pageLayout?.contactOrder).map((r) => r.block));
  return out;
}

/** Ocean sidebar: name + title (mirrors ocean-side-name / ocean-side-title). */
export function buildOceanSidebarIdentity(
  cvData: CVData,
  theme: DocxTheme
): DocxBlock[] {
  const out: DocxBlock[] = [];
  const name = cvData.personal.fullName?.trim();
  if (name) {
    out.push(
      new Paragraph({
        spacing: { after: 40 },
        children: [
          ...run(theme, name, {
            bold: true,
            size: 40,
            color: 'FFFFFF',
          }),
        ],
      })
    );
  }
  const jobTitle = cvData.personal.title?.trim();
  if (jobTitle) {
    out.push(
      new Paragraph({
        spacing: { after: 160 },
        children: [
          ...run(theme, jobTitle, {
            italics: true,
            size: 18,
            color: theme.accent,
          }),
        ],
      })
    );
  }
  return out;
}

/** Midnight sidebar name block (centered). */
export function buildMidnightSidebarIdentity(
  cvData: CVData,
  theme: DocxTheme
): DocxBlock[] {
  const out: DocxBlock[] = [];
  const name = cvData.personal.fullName?.trim();
  if (name) {
    out.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 40 },
        children: [
          ...run(theme, name, {
            bold: true,
            size: 28,
            color: 'FFFFFF',
          }),
        ],
      })
    );
  }
  const title = cvData.personal.title?.trim();
  if (title) {
    out.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 80 },
        children: [
          ...run(theme, title, { size: 18, color: theme.sidebarText }),
        ],
      })
    );
  }
  return out;
}
