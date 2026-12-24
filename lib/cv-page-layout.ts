import type { CVData, CVPageLayout, TemplateId } from '@/src/types/cv.types';
import type { CVSectionVisibilityKey } from '@/types';
import {
  CV_TEMPLATE_SECTION_KEYS_ALL,
  fixedSideSections,
  TEMPLATE_CONFIGS,
} from '@/src/config/templateConfig';
import { cvSectionHasFilledContent } from '@/lib/cv-sidebar-content';
import { isCvSectionVisible } from '@/lib/cv-section-visibility';
import { labelToNamedPersonalLinkKey } from '@/lib/profile-links';

/** Layout changes people make on top of a template: columns, order, spacing, contact details. */

export type PageColumns = NonNullable<CVPageLayout['columns']>;
export type PageSpacing = NonNullable<CVPageLayout['spacing']>;
export type ContactAlign = NonNullable<CVPageLayout['contactAlign']>;

export const SIDE_WIDTH = { min: 26, max: 42 } as const;

/** Goes to the side when a one-column template gets a side column. */
const DEFAULT_SIDE = ['skills', 'languages', 'certifications', 'interests'];
const TEMPLATE_SIDE_WIDTH: Partial<Record<TemplateId, number>> = { technical: 32, creative: 34 };

function stringList(raw: unknown): string[] | undefined {
  return Array.isArray(raw)
    ? [...new Set(raw.filter((x): x is string => typeof x === 'string'))]
    : undefined;
}

function sectionList(raw: unknown): string[] | undefined {
  return stringList(raw)?.filter((k) => k !== 'personal' && CV_TEMPLATE_SECTION_KEYS_ALL.includes(k));
}

function oneOf<T extends string>(raw: unknown, allowed: readonly T[]): T | undefined {
  return allowed.find((v) => v === raw);
}

/** Reads a saved or posted layout, dropping anything malformed. Undefined when nothing was changed. */
export function parsePageLayout(raw: unknown): CVPageLayout | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const width = typeof r.sideWidth === 'number' && Number.isFinite(r.sideWidth) ? r.sideWidth : null;
  const layout: CVPageLayout = {
    columns: oneOf(r.columns, ['one', 'left', 'right']),
    sideWidth:
      width === null
        ? undefined
        : Math.min(SIDE_WIDTH.max, Math.max(SIDE_WIDTH.min, Math.round(width))),
    sideSections: sectionList(r.sideSections),
    sectionOrder: sectionList(r.sectionOrder),
    spacing: oneOf(r.spacing, ['compact', 'normal', 'roomy']),
    contactAlign: oneOf(r.contactAlign, ['left', 'center', 'right']),
    contactOrder: stringList(r.contactOrder),
    contactHidden: stringList(r.contactHidden),
  };
  const set = Object.entries(layout).filter(([, v]) => v !== undefined);
  return set.length ? (Object.fromEntries(set) as CVPageLayout) : undefined;
}

// ── Sections and columns ────────────────────────────────────────────────────

/** `saved` with any missing section put next to its neighbours in `catalog`. */
function completeOrder(saved: readonly string[], catalog: readonly string[]): string[] {
  const out = saved.filter((k) => catalog.includes(k));
  catalog.forEach((key, i) => {
    if (out.includes(key)) return;
    const before = catalog.slice(0, i).reverse().find((k) => out.includes(k));
    out.splice(before ? out.indexOf(before) + 1 : 0, 0, key);
  });
  return out;
}

export interface ResolvedPageLayout {
  columns: PageColumns;
  /** False when the template draws its own columns. */
  canChangeColumns: boolean;
  sideWidth: number;
  main: string[];
  side: string[];
  spacing: PageSpacing;
  contactAlign: ContactAlign;
}

function visibilityKey(section: string): CVSectionVisibilityKey {
  return (section === 'references' ? 'referrals' : section) as CVSectionVisibilityKey;
}

/** Whether a section has text and is switched on, so it takes up room on the page. */
export function sectionIsOnPage(cv: CVData, section: string): boolean {
  const key = visibilityKey(section);
  return cvSectionHasFilledContent(key, cv) && isCvSectionVisible(key, cv.sectionVisibility);
}

/** Editor sections with a fixed place at the top of the CV. */
export const FIXED_SECTIONS: readonly string[] = ['photo', 'header', 'address'];

export function resolvePageLayout(cv: CVData, templateId: TemplateId): ResolvedPageLayout {
  const cfg = TEMPLATE_CONFIGS[templateId];
  const own = cv.pageLayout ?? {};
  const fixed = fixedSideSections(templateId);
  const catalog = cfg.sectionOrder.filter((k) => k !== 'personal');
  const order = completeOrder(own.sectionOrder ?? catalog, catalog);
  const templateSide = fixed ?? cfg.sidebarSections ?? DEFAULT_SIDE;
  const chosen = fixed ? fixed : (own.sideSections ?? templateSide);

  let columns: PageColumns = fixed
    ? fixed.length
      ? 'left'
      : 'one'
    : (own.columns ?? (cfg.layout === 'two-column' ? (cfg.sidebarSide ?? 'left') : 'one'));
  // An empty side column would only waste room, once people decide what goes there.
  const decided = own.columns !== undefined || own.sideSections !== undefined;
  if (!fixed && decided && columns !== 'one' && !chosen.some((k) => sectionIsOnPage(cv, k))) {
    columns = 'one';
  }

  const hasSide = columns !== 'one';
  const sideOrder = !fixed && own.sectionOrder ? order.filter((k) => chosen.includes(k)) : chosen;
  return {
    columns,
    canChangeColumns: !fixed,
    sideWidth: own.sideWidth ?? TEMPLATE_SIDE_WIDTH[templateId] ?? 33,
    main: hasSide ? order.filter((k) => !chosen.includes(k)) : order,
    side: hasSide ? [...sideOrder] : [],
    spacing: own.spacing ?? 'normal',
    contactAlign: own.contactAlign ?? (templateId === 'high-school' ? 'center' : 'left'),
  };
}

function withLayout(cv: CVData, change: CVPageLayout): CVData {
  return { ...cv, pageLayout: { ...cv.pageLayout, ...change } };
}

export function setPageLayout(cv: CVData, change: CVPageLayout): CVData {
  return withLayout(cv, change);
}

/** The section a move would swap with, or null at the end of its column. */
function neighbour(cv: CVData, list: readonly string[], section: string, step: -1 | 1): string | null {
  for (let i = list.indexOf(section) + step; list.includes(section) && i >= 0 && i < list.length; i += step) {
    if (sectionIsOnPage(cv, list[i])) return list[i];
  }
  return null;
}

export function canMoveSection(cv: CVData, templateId: TemplateId, section: string, step: -1 | 1): boolean {
  const { main, side, canChangeColumns } = resolvePageLayout(cv, templateId);
  if (!canChangeColumns && side.includes(section)) return false;
  return neighbour(cv, side.includes(section) ? side : main, section, step) !== null;
}

/** Moves a section up or down within its own column. */
export function moveSection(cv: CVData, templateId: TemplateId, section: string, step: -1 | 1): CVData {
  const { main, side } = resolvePageLayout(cv, templateId);
  const other = neighbour(cv, side.includes(section) ? side : main, section, step);
  if (!other) return cv;
  const order = [...main, ...side].filter((k) => k !== section);
  order.splice(order.indexOf(other) + (step === 1 ? 1 : 0), 0, section);
  return withLayout(cv, { sectionOrder: order });
}

/** Puts a section right before or after another one, also in the other column. */
export function placeSection(
  cv: CVData,
  templateId: TemplateId,
  section: string,
  target: string,
  after: boolean
): CVData {
  const { main, side, canChangeColumns } = resolvePageLayout(cv, templateId);
  const toSide = side.includes(target);
  const crosses = toSide !== side.includes(section);
  if (section === target || (!canChangeColumns && (crosses || toSide))) return cv;
  const before = [...main, ...side];
  const order = before.filter((k) => k !== section);
  order.splice(order.indexOf(target) + (after ? 1 : 0), 0, section);
  if (!crosses && order.join() === before.join()) return cv;
  const others = side.filter((k) => k !== section);
  return withLayout(cv, {
    sectionOrder: order,
    ...(crosses ? { sideSections: toSide ? [...others, section] : others } : {}),
  });
}

/** Moves a section to the side column or back. Gives a one-column CV a side column when needed. */
export function setSectionSide(cv: CVData, templateId: TemplateId, section: string, toSide: boolean): CVData {
  const { main, side, columns, canChangeColumns } = resolvePageLayout(cv, templateId);
  if (!canChangeColumns) return cv;
  const next = side.filter((k) => k !== section);
  if (toSide) next.push(section);
  return withLayout(cv, {
    sectionOrder: [...main, ...side],
    sideSections: next,
    ...(toSide && columns === 'one' ? { columns: 'left' as const } : {}),
  });
}

export function setColumns(cv: CVData, templateId: TemplateId, columns: PageColumns): CVData {
  const next = withLayout(cv, { columns });
  if (columns === 'one' || resolvePageLayout(next, templateId).columns === columns) return next;
  // Nothing on the page is set to go beside the rest yet: start with what usually does.
  const usual = (TEMPLATE_CONFIGS[templateId].sidebarSections ?? DEFAULT_SIDE).filter((k) =>
    sectionIsOnPage(cv, k)
  );
  const fallback = resolvePageLayout(cv, templateId).main.filter((k) => sectionIsOnPage(cv, k)).slice(-1);
  return withLayout(next, { sideSections: usual.length ? usual : fallback });
}

// ── Contact details ─────────────────────────────────────────────────────────

const LINK_LABELS = [
  ['linkedin', 'LinkedIn'],
  ['github', 'GitHub'],
  ['portfolio', 'Portfolio'],
  ['website', 'Website'],
  ['behance', 'Behance'],
  ['dribbble', 'Dribbble'],
  ['orcid', 'ORCID'],
  ['googleScholar', 'Scholar'],
  ['researchGate', 'ResearchGate'],
] as const;

export interface ContactDetail {
  /** Same keys as `contactKey` in sections.js. */
  key: string;
  label: string;
}

/** Every filled contact detail in the template's own order. Matches profileLinks() in sections.js. */
export function contactDetails(cv: CVData): ContactDetail[] {
  const p = cv.personal;
  const links = p.links ?? {};
  const out: ContactDetail[] = [];
  const add = (key: string, label: string, value: string | undefined) => {
    if (value?.trim()) out.push({ key, label });
  };
  add('email', 'Email', p.email);
  add('phone', 'Phone', p.phone);
  add('location', 'Location', p.location);
  add('address', 'Address', cv.postalAddress);
  for (const [key, label] of LINK_LABELS) add(key, label, links[key]);
  for (const item of links.other ?? []) {
    const named = labelToNamedPersonalLinkKey(item.label);
    if (named && links[named]?.trim() === item.url?.trim()) continue;
    if (item.id) add(`other.${item.id}`, item.label?.trim() || 'Link', item.url);
  }
  return out;
}

export function sortContacts<T extends { key: string }>(items: T[], order: string[] | undefined): T[] {
  if (!order?.length) return items;
  const rank = (key: string) => (order.includes(key) ? order.indexOf(key) : order.length);
  return [...items].sort((a, b) => rank(a.key) - rank(b.key));
}

export function shownContacts(cv: CVData): ContactDetail[] {
  const hidden = cv.pageLayout?.contactHidden ?? [];
  return sortContacts(contactDetails(cv), cv.pageLayout?.contactOrder).filter(
    (c) => !hidden.includes(c.key)
  );
}

export function hiddenContacts(cv: CVData): ContactDetail[] {
  const hidden = cv.pageLayout?.contactHidden ?? [];
  return contactDetails(cv).filter((c) => hidden.includes(c.key));
}

export function moveContact(cv: CVData, key: string, step: -1 | 1): CVData {
  const keys = shownContacts(cv).map((c) => c.key);
  const i = keys.indexOf(key);
  const j = i + step;
  if (i < 0 || j < 0 || j >= keys.length) return cv;
  [keys[i], keys[j]] = [keys[j], keys[i]];
  return withLayout(cv, { contactOrder: keys });
}

export function setContactHidden(cv: CVData, key: string, hide: boolean): CVData {
  const others = (cv.pageLayout?.contactHidden ?? []).filter((k) => k !== key);
  return withLayout(cv, { contactHidden: hide ? [...others, key] : others });
}

/** Leaves out hidden contact details. For rendering only: the saved details stay. */
export function withoutHiddenContacts(cv: CVData): CVData {
  const hidden = cv.pageLayout?.contactHidden;
  if (!hidden?.length) return cv;
  const links = { ...cv.personal.links };
  for (const [key] of LINK_LABELS) if (hidden.includes(key)) links[key] = undefined;
  // The same link can also sit in the "additional links" list, under its label. Links there
  // are blanked, not taken out: the page finds the others by their place in the list.
  links.other = links.other?.map((item) => {
    const named = labelToNamedPersonalLinkKey(item.label);
    const hide = hidden.includes(`other.${item.id}`) || (named !== null && hidden.includes(named));
    return hide ? { ...item, url: '' } : item;
  });
  return {
    ...cv,
    postalAddress: hidden.includes('address') ? undefined : cv.postalAddress,
    personal: {
      ...cv.personal,
      email: hidden.includes('email') ? '' : cv.personal.email,
      phone: hidden.includes('phone') ? '' : cv.personal.phone,
      location: hidden.includes('location') ? '' : cv.personal.location,
      links,
    },
  };
}

// ── CSS ─────────────────────────────────────────────────────────────────────

/*
 * `:where(.cv-page)` keeps these as weak as the template rules they follow, so
 * "no gap after the last entry" and the steps that shorten a CV still win.
 */
const SPACING_CSS: Record<PageSpacing, string> = {
  compact: `
.cv-page { line-height: 1.32; }
.cv-section { margin-bottom: 8pt; }
.cv-section > h2 { margin-bottom: 4pt; }
.cv-header + .cv-section { margin-top: 8pt; }
.cv-card { margin-bottom: 5pt; }
.cv-bullets { margin-top: 2pt; }
.cv-bullets li { margin-bottom: 0.5pt; }
.skill-group { margin-bottom: 4pt; }`,
  normal: '',
  roomy: `
.cv-page { line-height: 1.6; }
.cv-section { margin-bottom: 19pt; }
.cv-section > h2 { margin-bottom: 9pt; }
.cv-header + .cv-section { margin-top: 18pt; }
.cv-card { margin-bottom: 12pt; }
.cv-bullets { margin-top: 5pt; }
.cv-bullets li { margin-bottom: 4.5pt; }
.skill-group { margin-bottom: 11pt; }`,
};

/** CSS for a changed layout; '' when the CV follows its template. Goes after the template's CSS. */
export function pageLayoutCss(cv: CVData, templateId: TemplateId): string {
  const own = cv.pageLayout;
  if (!own) return '';
  const page = resolvePageLayout(cv, templateId);
  const tpl = `.cv-page.tpl-${templateId}`;
  const css: string[] = [];
  if (page.canChangeColumns) {
    if (page.columns === 'one') {
      css.push(`${tpl} { --side-w: 0px; --side-bg: none; }`);
      if (templateId === 'technical') {
        css.push('.cv-flow .cv-section-title { color: var(--cv-accent); border-bottom-color: #99f6e4; }');
      }
      if (templateId === 'creative') {
        css.push(
          '.cv-flow { margin-top: -6mm; }',
          '.cv-header { padding-left: var(--page-x); padding-right: var(--page-x); }'
        );
      }
      if (templateId === 'portrait') {
        // The photo is as wide as the side column, so it needs its own width without one.
        css.push(
          '.cv-photo { width: 52mm; }',
          '.cv-header .cv-header-text { padding-right: var(--page-x); }',
          '.cv-header:not(:has(.cv-photo)) .cv-header-text { padding-left: var(--page-x); }'
        );
      }
      if (templateId === 'arch') {
        // The arch is as wide as the side column, so it needs its own width without one.
        css.push(
          '.cv-photo { width: 44mm; height: 52mm; margin-left: var(--page-x); margin-right: 0; }',
          '.cv-header .cv-header-text { padding-right: var(--page-x); }',
          '.cv-header:not(:has(.cv-photo)) .cv-header-text { padding-left: var(--page-x); }'
        );
      }
    } else {
      if (TEMPLATE_CONFIGS[templateId].layout !== 'two-column') {
        css.push(
          `${tpl} { --side-w: 33%; --side-bg: #f1f5f9; }`,
          '.cv-sidebar .skill-list { grid-template-columns: minmax(0, 1fr); }'
        );
      }
      if (own.sideWidth) css.push(`${tpl} { --side-w: ${page.sideWidth}%; }`);
      if (page.columns === 'left' && TEMPLATE_CONFIGS[templateId].sidebarSide === 'right') {
        css.push(
          '.cv-page .cv-two-col { grid-template-columns: var(--side-w) minmax(0, 1fr); }',
          '.cv-page .cv-two-col > .cv-sidebar { grid-column: 1; padding-left: 12mm; padding-right: 4mm; }',
          '.cv-page .cv-two-col > .cv-main { grid-column: 2; padding-left: 6mm; padding-right: 12mm; }',
          '@media print { .cv-page::before { left: 0; right: auto; } }'
        );
      }
      if (page.columns === 'right') {
        css.push(
          '.cv-page .cv-two-col { grid-template-columns: minmax(0, 1fr) var(--side-w); }',
          '.cv-page .cv-two-col > .cv-sidebar { grid-column: 2; }',
          '.cv-page .cv-two-col > .cv-main { grid-column: 1; padding-left: 12mm; padding-right: 8mm; }',
          '@media print { .cv-page::before { left: auto; right: 0; } }'
        );
        if (templateId === 'creative') css.push('.cv-header { padding-left: 12mm; padding-right: 8mm; }');
        if (templateId === 'arch' || templateId === 'portrait') {
          css.push(
            '.cv-header { flex-direction: row-reverse; }',
            '.cv-header .cv-header-text { padding-left: 12mm; padding-right: 8mm; }',
            '.cv-header:has(+ .cv-two-col):not(:has(.cv-photo)) .cv-header-text { margin-left: 0; margin-right: var(--side-w); }'
          );
        }
      }
    }
    if (templateId === 'modern' || templateId === 'creative') {
      // Out of the side column, a skill on every line would waste most of the page.
      css.push(
        ':is(.cv-flow, .cv-main) .skill-list:not(.skill-list--rated) { display: flex; flex-wrap: wrap; column-gap: 14pt; }'
      );
    }
    if (own.contactAlign) {
      css.push(
        `.cv-page .cv-contact { text-align: ${page.contactAlign}; }`,
        '.cv-page .cv-header-text { flex: 1; min-width: 0; }'
      );
    }
  }
  css.push(SPACING_CSS[page.spacing]);
  return css.join('\n');
}
