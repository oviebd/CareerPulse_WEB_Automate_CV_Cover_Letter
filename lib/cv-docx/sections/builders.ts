import type { CVData, CustomSection } from '@/src/types/cv.types';
import { ExternalHyperlink, Paragraph, TextRun } from 'docx';
import type { DocxBlock, DocxTheme, SectionContext } from '../types';
import {
  bodyParagraph,
  bullet,
  bulletList,
  competenciesGrid,
  entryHeader,
  hyperlinkRun,
  labeledLine,
  run,
  sectionHeading,
  sidebarHeading,
  skillBarBlock,
  skillDotsParagraph,
  subline,
  timelineExperienceBlock,
} from '../primitives';
import { dateRange, formatYm, sectionTitleFor } from '../utils';
import { headingText, labelText, withLabel } from '@/lib/cv-labels';
import { entryLinkLabelKey, otherLinkLabelKey, profileLinkLabelKey, shortAddress } from '@/lib/cv-links';
import { sortContacts } from '@/lib/cv-page-layout';
import { plainText } from '@/lib/cv-text-format';
import { labelToNamedPersonalLinkKey } from '@/lib/profile-links';

const RATING_LABELS = ['', 'Beginner', 'Basic', 'Intermediate', 'Advanced', 'Professional'];

function skillRatingLabel(cv: CVData, rating: number): string {
  const r = Math.min(5, Math.max(1, rating));
  return labelText(cv, `rating-${r}`, RATING_LABELS[r] ?? 'Intermediate');
}

function title(ctx: SectionContext, key: string): string {
  return headingText(ctx.cvData, key, sectionTitleFor(key, ctx.theme.templateId));
}

/** "Sydney · Remote" */
function placeOf(cv: CVData, e: CVData['experience'][number]): string {
  return [e.location, e.remote ? labelText(cv, 'remote', 'Remote') : ''].filter(Boolean).join(' · ');
}

function technologies(cv: CVData, list: string[]): string {
  return withLabel(cv, 'technologies', 'Technologies:', list.join(', '));
}

export function buildSummary(ctx: SectionContext): DocxBlock[] {
  if (!ctx.cvData.summary?.trim()) return [];
  return [
    sectionHeading(ctx.theme, title(ctx, 'summary')),
    bodyParagraph(ctx.theme, ctx.cvData.summary),
  ];
}

export function buildExperience(ctx: SectionContext): DocxBlock[] {
  const { cvData, theme } = ctx;
  if (!(cvData.experience ?? []).length) return [];
  const out: DocxBlock[] = [sectionHeading(theme, title(ctx, 'experience'))];
  for (const e of cvData.experience ?? []) {
    const dates = dateRange(e.startDate, e.endDate, e.current, cvData);
    if (theme.templateId === 'ocean-slate') {
      out.push(entryHeader(theme, e.role, dates));
      if (e.company) out.push(subline(theme, e.company));
      if (e.location) {
        out.push(subline(theme, placeOf(cvData, e)));
      }
      out.push(...bulletList(theme, e));
      if (e.technologies?.length) {
        out.push(subline(theme, technologies(cvData, e.technologies)));
      }
      continue;
    }
    if (theme.experienceStyle === 'timeline') {
      out.push(
        ...timelineExperienceBlock(
          theme,
          e.company,
          e.role,
          dates,
          bulletList(theme, e)
        )
      );
      if (e.location) {
        out.push(subline(theme, placeOf(cvData, e)));
      }
      continue;
    }
    out.push(entryHeader(theme, e.company, dates));
    if (e.role) out.push(subline(theme, e.role));
    if (e.location) {
      out.push(subline(theme, placeOf(cvData, e)));
    }
    out.push(...bulletList(theme, e));
    if (e.technologies?.length) {
      out.push(subline(theme, technologies(cvData, e.technologies)));
    }
  }
  return out;
}

export function buildEducation(ctx: SectionContext): DocxBlock[] {
  const { cvData, theme } = ctx;
  if (!(cvData.education ?? []).length) return [];
  const heading = ctx.inSidebar
    ? sidebarHeading(theme, title(ctx, 'education'))
    : sectionHeading(theme, title(ctx, 'education'));
  const out: DocxBlock[] = [heading];
  const academic = theme.educationDetail === 'academic';
  for (const e of cvData.education ?? []) {
    const degreeLine = [e.degree, e.field].filter(Boolean).join(' · ');
    const dates = dateRange(e.startDate, e.endDate, e.current, cvData);
    if (ctx.inSidebar) {
      out.push(
        entryHeader(theme, e.institution, dates, {
          inSidebar: true,
          compact: true,
        })
      );
      if (degreeLine) out.push(subline(theme, degreeLine, undefined, { inSidebar: true }));
      if (e.gpa) out.push(subline(theme, withLabel(cvData, 'gpa', 'GPA:', e.gpa), undefined, { inSidebar: true }));
      continue;
    }
    out.push(entryHeader(theme, e.institution, dates));
    if (degreeLine) out.push(subline(theme, degreeLine));
    if (e.gpa) out.push(subline(theme, withLabel(cvData, 'gpa', 'GPA:', e.gpa)));
    if (academic) {
      if (e.thesis) out.push(subline(theme, withLabel(cvData, 'thesis', 'Thesis:', e.thesis)));
      if (e.advisor) out.push(subline(theme, withLabel(cvData, 'advisor', 'Advisor:', e.advisor)));
      if (e.coursework?.length) {
        out.push(subline(theme, withLabel(cvData, 'coursework', 'Coursework:', e.coursework.join(', '))));
      }
      if (e.honors?.length) {
        out.push(subline(theme, withLabel(cvData, 'honors', 'Honors:', e.honors.join(', '))));
      }
    }
  }
  return out;
}

function skillCategoryHeading(theme: DocxTheme, category: string): Paragraph {
  return new Paragraph({
    spacing: { after: 40, before: 80 },
    children: [
      ...run(theme, category, {
        bold: true,
        size: 20,
        color: theme.templateId === 'ocean-slate' ? theme.accent : theme.bodyColor,
      }),
    ],
  });
}

/** Templates that keep one comma-separated skills line per category (HTML compact path). */
function skillsDocxInlineByCategory(theme: DocxTheme): boolean {
  return (
    theme.skillDisplay === 'inline' ||
    ['classic', 'academic', 'minimal', 'healthcare', 'entry-level'].includes(
      theme.templateId
    )
  );
}

export function buildSkills(ctx: SectionContext): DocxBlock[] {
  const { cvData, theme } = ctx;
  const groups = (cvData.skills ?? []).filter((g) => (g.items ?? []).length > 0);
  if (!groups.length) return [];

  const heading = ctx.inSidebar
    ? sidebarHeading(theme, title(ctx, 'skills'))
    : sectionHeading(theme, title(ctx, 'skills'));
  const out: DocxBlock[] = [heading];

  if (theme.templateId === 'executive' && !ctx.inSidebar) {
    if (theme.googleDocsCompat) {
      for (const g of groups) {
        const names = (g.items ?? []).map((i) => i.name).filter(Boolean);
        if (names.length) out.push(labeledLine(theme, g.category, names.join(', ')));
      }
      return out;
    }
    out.push(
      competenciesGrid(
        theme,
        groups.map((g) => ({
          category: g.category,
          items: (g.items ?? []).map((i) => i.name).filter(Boolean),
        }))
      )
    );
    return out;
  }

  const inlineByCategory = skillsDocxInlineByCategory(theme);

  for (const g of groups) {
    const items = g.items ?? [];
    const category = (g.category ?? '').trim();

    if (inlineByCategory) {
      const names = items.map((i) => i.name).filter(Boolean);
      if (names.length) out.push(labeledLine(theme, category || 'Skills', names.join(', ')));
      continue;
    }

    if (category) {
      out.push(skillCategoryHeading(theme, category));
    }

    if (theme.googleDocsCompat && (theme.skillDisplay === 'bars' || theme.skillDisplay === 'dots')) {
      for (const item of items) {
        if (!item.name) continue;
        const label = skillRatingLabel(cvData, item.rating ?? 3);
        out.push(bullet(theme, `${item.name} — ${label}`));
      }
    } else if (theme.skillDisplay === 'bars') {
      for (const item of items) {
        if (!item.name) continue;
        out.push(
          ...skillBarBlock(theme, item.name, item.rating ?? 3, {
            inSidebar: ctx.inSidebar,
            showLabel: theme.templateId === 'ocean-slate',
            label: cvData.labels?.[`rating-${item.rating ?? 3}`],
          })
        );
      }
    } else if (theme.skillDisplay === 'dots') {
      for (const item of items) {
        if (!item.name) continue;
        out.push(skillDotsParagraph(theme, item.name, item.rating ?? 3));
      }
    } else if (theme.skillDisplay === 'chips') {
      for (const item of items) {
        if (!item.name) continue;
        out.push(bullet(theme, item.name));
      }
    } else {
      // sidebar-compact and other separate-line modes
      for (const item of items) {
        if (!item.name) continue;
        out.push(bullet(theme, item.name));
      }
    }
  }
  return out;
}

export function buildProjects(ctx: SectionContext): DocxBlock[] {
  const { cvData, theme } = ctx;
  if (!(cvData.projects ?? []).length) return [];
  const out: DocxBlock[] = [sectionHeading(theme, title(ctx, 'projects'))];
  for (const [i, p] of (cvData.projects ?? []).entries()) {
    out.push(entryHeader(theme, p.name, dateRange(p.startDate, p.endDate, p.current, cvData)));
    if (p.role) out.push(subline(theme, p.role));
    if (p.description) out.push(bodyParagraph(theme, p.description));
    out.push(...bulletList(theme, p));
    if (p.technologies?.length) {
      out.push(subline(theme, technologies(cvData, p.technologies)));
    }
    (p.links ?? []).forEach((l, n) => {
      if (!l.url) return;
      const key = entryLinkLabelKey('projects', p.id, i, n);
      const before = isBareLinkName(cvData, l.label, key) ? [] : run(theme, `${l.label}: `, { size: 19 });
      out.push(subline(theme, [...before, linkRun(theme, cvData, key, l.url)]));
    });
  }
  return out;
}

/** Same labels as sections.js; published needs none. */
const PUB_STATUS: Record<string, string | undefined> = {
  'in-press': 'In press',
  'under-review': 'Under review',
};

export function buildPublications(ctx: SectionContext): DocxBlock[] {
  const { cvData, theme } = ctx;
  if (!(cvData.publications ?? []).length) return [];
  const out: DocxBlock[] = [sectionHeading(theme, title(ctx, 'publications'))];
  let idx = 0;
  for (const p of cvData.publications ?? []) {
    idx += 1;
    const prefix =
      theme.publicationStyle === 'numbered' ? `[${idx}] ` : '';
    out.push(entryHeader(theme, `${prefix}${p.title}`, p.year));
    const status = PUB_STATUS[p.status];
    const bits = [(p.authors ?? []).join(', '), p.journal, p.year, status && labelText(cvData, `status-${p.status}`, status)]
      .filter(Boolean)
      .join('. ');
    if (bits) out.push(subline(theme, bits));
    if (p.doi) out.push(subline(theme, withLabel(cvData, 'doi', 'DOI:', p.doi)));
    if (p.url) {
      const key = entryLinkLabelKey('publications', p.id, idx - 1);
      out.push(subline(theme, [linkRun(theme, cvData, key, p.url)]));
    }
  }
  return out;
}

export function buildResearch(ctx: SectionContext): DocxBlock[] {
  const { cvData, theme } = ctx;
  if (!(cvData.research ?? []).length) return [];
  const out: DocxBlock[] = [sectionHeading(theme, title(ctx, 'research'))];
  for (const r of cvData.research ?? []) {
    out.push(entryHeader(theme, r.title, dateRange(r.startDate, r.endDate, r.current, cvData)));
    const who = [r.role, r.institution].filter(Boolean).join(' · ');
    if (who) out.push(subline(theme, who));
    if (r.description) out.push(bodyParagraph(theme, r.description));
    if (r.funding) out.push(subline(theme, withLabel(cvData, 'funding', 'Funding:', r.funding)));
  }
  return out;
}

export function buildCertifications(ctx: SectionContext): DocxBlock[] {
  const { cvData, theme } = ctx;
  if (!(cvData.certifications ?? []).length) return [];
  const heading = ctx.inSidebar
    ? sidebarHeading(theme, title(ctx, 'certifications'))
    : sectionHeading(theme, title(ctx, 'certifications'));
  const out: DocxBlock[] = [heading];
  for (const [i, c] of (cvData.certifications ?? []).entries()) {
    out.push(entryHeader(theme, c.name, formatYm(c.date)));
    if (c.issuer) out.push(subline(theme, c.issuer));
    if (c.credentialId) out.push(subline(theme, withLabel(cvData, 'credential-id', 'Credential ID:', c.credentialId)));
    if (c.expiry) out.push(subline(theme, withLabel(cvData, 'valid-until', 'Valid until:', formatYm(c.expiry))));
    if (c.url) {
      const key = entryLinkLabelKey('certifications', c.id, i);
      out.push(subline(theme, [linkRun(theme, cvData, key, c.url)]));
    }
  }
  return out;
}

export function buildAwards(ctx: SectionContext): DocxBlock[] {
  const { cvData, theme } = ctx;
  if (!(cvData.awards ?? []).length) return [];
  const out: DocxBlock[] = [sectionHeading(theme, title(ctx, 'awards'))];
  for (const a of cvData.awards ?? []) {
    out.push(entryHeader(theme, a.title, formatYm(a.date)));
    if (a.issuer) out.push(subline(theme, a.issuer));
    if (a.description) out.push(bodyParagraph(theme, a.description));
  }
  return out;
}

export function buildVolunteer(ctx: SectionContext): DocxBlock[] {
  const { cvData, theme } = ctx;
  if (!(cvData.volunteer ?? []).length) return [];
  const out: DocxBlock[] = [sectionHeading(theme, title(ctx, 'volunteer'))];
  for (const v of cvData.volunteer ?? []) {
    out.push(
      entryHeader(theme, v.organization, dateRange(v.startDate, v.endDate, v.current, cvData))
    );
    if (v.role) out.push(subline(theme, v.role));
    if (v.description) out.push(bodyParagraph(theme, v.description));
  }
  return out;
}

export function buildLanguages(ctx: SectionContext): DocxBlock[] {
  const { cvData, theme } = ctx;
  const rows = (cvData.languages ?? []).filter((l) => l.name);
  if (!rows.length) return [];
  const heading = ctx.inSidebar
    ? sidebarHeading(theme, title(ctx, 'languages'))
    : sectionHeading(theme, title(ctx, 'languages'));
  const out: DocxBlock[] = [heading];
  for (const l of rows) {
    const prof = l.proficiency
      ? labelText(cvData, `level-${l.proficiency}`, l.proficiency.charAt(0).toUpperCase() + l.proficiency.slice(1))
      : '';
    if (ctx.inSidebar) {
      out.push(
        subline(theme, prof ? `${l.name} · ${prof}` : l.name, undefined, {
          inSidebar: true,
        })
      );
    } else {
      out.push(labeledLine(theme, l.name, prof));
    }
  }
  return out;
}

export function buildInterests(ctx: SectionContext): DocxBlock[] {
  const { cvData, theme } = ctx;
  const items = (cvData.interests ?? []).filter(Boolean);
  if (!items.length) return [];
  const heading = ctx.inSidebar
    ? sidebarHeading(theme, title(ctx, 'interests'))
    : sectionHeading(theme, title(ctx, 'interests'));
  return [
    heading,
    new Paragraph({
      spacing: { after: 60 },
      children: [
        ...run(theme, items.join('  ·  '), {
          size: 18,
          color: ctx.inSidebar ? theme.sidebarText : theme.mutedColor,
        }),
      ],
    }),
  ];
}

export function buildReferences(ctx: SectionContext): DocxBlock[] {
  const { cvData, theme } = ctx;
  if (!(cvData.references ?? []).length) return [];
  const heading = ctx.inSidebar
    ? sidebarHeading(theme, title(ctx, 'references'))
    : sectionHeading(theme, title(ctx, 'references'));
  const out: DocxBlock[] = [heading];
  for (const r of cvData.references ?? []) {
    if (ctx.inSidebar) {
      out.push(entryHeader(theme, r.name, '', { inSidebar: true, compact: true }));
      const sub = [r.role, r.company].filter(Boolean).join(', ');
      if (sub) out.push(subline(theme, sub, undefined, { inSidebar: true }));
      if (r.email) out.push(subline(theme, r.email, undefined, { inSidebar: true }));
      continue;
    }
    out.push(entryHeader(theme, r.name, ''));
    const sub = [r.role, r.company].filter(Boolean).join(' · ');
    if (sub) out.push(subline(theme, sub));
    if (r.email) out.push(subline(theme, r.email));
    if (r.phone) out.push(subline(theme, r.phone));
    if (r.relationship) out.push(subline(theme, r.relationship));
  }
  return out;
}

export function buildCustom(cs: CustomSection, theme: DocxTheme): DocxBlock[] {
  const out: DocxBlock[] = [sectionHeading(theme, cs.title)];
  for (const it of cs.items ?? []) {
    out.push(entryHeader(theme, it.heading, formatYm(it.date)));
    if (it.subheading) out.push(subline(theme, it.subheading));
    if (it.description) out.push(bodyParagraph(theme, it.description));
    out.push(...bulletList(theme, it));
  }
  return out;
}

const BUILDERS: Record<
  string,
  (ctx: SectionContext) => DocxBlock[]
> = {
  summary: buildSummary,
  experience: buildExperience,
  education: buildEducation,
  skills: buildSkills,
  projects: buildProjects,
  publications: buildPublications,
  research: buildResearch,
  certifications: buildCertifications,
  awards: buildAwards,
  volunteer: buildVolunteer,
  languages: buildLanguages,
  interests: buildInterests,
  references: buildReferences,
};

export function buildSection(
  key: string,
  ctx: SectionContext
): DocxBlock[] {
  if (key === 'personal') return [];
  if (key === 'custom') {
    return (ctx.cvData.custom ?? []).flatMap((cs) =>
      buildCustom(cs, ctx.theme)
    );
  }
  const fn = BUILDERS[key];
  return fn ? fn(ctx) : [];
}

interface ContactPart {
  /** Same keys as `contactDetails` in lib/cv-page-layout.ts. */
  key: string;
  runs: InlineRun[];
}

type InlineRun = TextRun | ExternalHyperlink;

/** A link with the short address or the user's own words; `key` is their label. */
export function linkRun(
  theme: DocxTheme,
  cv: CVData,
  key: string,
  url: string,
  opts?: { size?: number; color?: string }
): ExternalHyperlink {
  return hyperlinkRun(theme, url, { ...opts, displayText: headingText(cv, key, shortAddress(url)) });
}

/** "Link" says nothing next to words of the user's own. Same as in sections.js. */
function isBareLinkName(cv: CVData, label: string, key: string): boolean {
  return Boolean(cv.labels?.[key]?.trim()) && (!label?.trim() || /^link$/i.test(plainText(label).trim()));
}

export function contactBasics(cvData: CVData): { key: string; text: string }[] {
  const p = cvData.personal;
  return [
    { key: 'email', text: p.email },
    { key: 'phone', text: p.phone },
    { key: 'location', text: p.location },
    { key: 'address', text: cvData.postalAddress ?? '' },
  ].filter((c) => c.text);
}

export function contactLine(cvData: CVData): string {
  return contactBasics(cvData)
    .map((c) => c.text)
    .join(' · ');
}

/** The header's contact lines: details and links apart, or one line in the order people chose. */
export function contactLines(theme: DocxTheme, cvData: CVData): (string | InlineRun[])[] {
  const order = cvData.pageLayout?.contactOrder;
  if (order?.length) {
    const size = 19;
    const basics = contactBasics(cvData).map((c) => ({
      key: c.key,
      runs: run(theme, c.text, { size, color: theme.mutedColor }),
    }));
    const parts = sortContacts([...basics, ...linkParts(theme, cvData)], order);
    return parts.length ? [joinParts(theme, parts, size)] : [];
  }
  const links = linksRuns(theme, cvData, { color: theme.linkColor });
  return [contactLine(cvData), links].filter((line) => line.length > 0);
}

function joinParts(theme: DocxTheme, parts: ContactPart[], size: number): InlineRun[] {
  return parts.flatMap((part, i) => (i > 0 ? [...run(theme, ' · ', { size }), ...part.runs] : part.runs));
}

function linkParts(theme: DocxTheme, cvData: CVData, opts?: LinkOptions): ContactPart[] {
  const l = cvData.personal.links ?? {};
  const size = opts?.size ?? (opts?.inSidebar ? 16 : 19);
  const color = opts?.color ?? theme.linkColor;
  const part = (key: string, label: string, url: string, words: string): ContactPart => ({
    key,
    runs: [
      ...(label ? run(theme, `${label}: `, { size }) : []),
      linkRun(theme, cvData, words, url, { size, color }),
    ],
  });
  const named = [
    ['linkedin', 'LinkedIn'],
    ['github', 'GitHub'],
    ['portfolio', 'Portfolio'],
    ['website', 'Website'],
    ['orcid', 'ORCID'],
    ['googleScholar', 'Scholar'],
    ['researchGate', 'ResearchGate'],
    ['behance', 'Behance'],
    ['dribbble', 'Dribbble'],
  ] as const;
  const parts = named.flatMap(([key, label]) => {
    const url = l[key];
    return url ? [part(key, label, url, profileLinkLabelKey(key))] : [];
  });
  (l.other ?? []).forEach((item, i) => {
    const url = item.url?.trim();
    if (!url || labelToNamedPersonalLinkKey(item.label)) return;
    const words = otherLinkLabelKey(item.id, i);
    const label = isBareLinkName(cvData, item.label, words) ? '' : item.label?.trim() || shortAddress(url);
    parts.push(part(`other.${item.id}`, label, url, words));
  });
  return parts;
}

interface LinkOptions {
  size?: number;
  color?: string;
  inSidebar?: boolean;
}

/**
 * Profile links as paragraph children: each URL is a clickable ExternalHyperlink
 * with short display text instead of the full raw URL (matching the PDF).
 */
export function linksRuns(theme: DocxTheme, cvData: CVData, opts?: LinkOptions): InlineRun[] {
  return joinParts(theme, linkParts(theme, cvData, opts), opts?.size ?? (opts?.inSidebar ? 16 : 19));
}
