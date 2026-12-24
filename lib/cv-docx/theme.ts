import { TEMPLATE_CONFIGS } from '@/src/config/templateConfig';
import type { CVData, TemplateId } from '@/src/types/cv.types';
import { resolvePageLayout } from '@/lib/cv-page-layout';
import { mapFont } from './fonts';
import type { DocxTheme, ExperienceStyle, SkillDisplayMode } from './types';
import { hexColor, isPremiumTemplate } from './utils';

const PREMIUM_SIDEBAR: Partial<
  Record<TemplateId, { bg: string; text: string; accent: string }>
> = {
  'amber-strike': { bg: '2C2C2C', text: 'CCCCCC', accent: 'F5C518' },
  'midnight-pro': { bg: '1B2137', text: 'A8B4CF', accent: '4F8EF7' },
  'golden-hour': { bg: '2C2416', text: 'D4C4A8', accent: 'F0B429' },
  'ocean-slate': { bg: '0D3349', text: 'B0C8D8', accent: '00C9A7' },
  'violet-edge': { bg: 'F3F0FF', text: '4C1D95', accent: 'A78BFA' },
};

function skillDisplayFor(
  id: TemplateId,
  cfg: Pick<(typeof TEMPLATE_CONFIGS)[TemplateId], 'layout' | 'showSkillBars'>,
  showSkillProficiency: boolean
): SkillDisplayMode {
  if (!showSkillProficiency) {
    if (id === 'technical') return 'chips';
    return cfg.layout === 'two-column' ? 'sidebar-compact' : 'inline';
  }
  if (id === 'technical') return 'chips';
  if (id === 'violet-edge') return 'dots';
  if (id === 'ocean-slate') return 'bars';
  if (cfg.showSkillBars) return 'bars';
  if (
    ['classic', 'academic', 'minimal', 'healthcare', 'entry-level'].includes(id)
  ) {
    return 'inline';
  }
  return cfg.layout === 'two-column' ? 'sidebar-compact' : 'inline';
}

function experienceStyleFor(id: TemplateId): ExperienceStyle {
  if (id === 'golden-hour' || id === 'violet-edge') return 'timeline';
  if (id === 'amber-strike') return 'card';
  return 'standard';
}

/** Resolve DOCX styling tokens from CVData + template config (mirrors sections.js accent rules). */
export function resolveDocxTheme(
  cvData: CVData,
  opts?: { singleColumn?: boolean }
): DocxTheme {
  const templateId = (cvData.meta?.templateId ?? 'classic') as TemplateId;
  const cfg = TEMPLATE_CONFIGS[templateId];
  const premium = isPremiumTemplate(templateId);
  const premiumPalette = PREMIUM_SIDEBAR[templateId];

  let accent: string;
  if (templateId === 'europass') {
    accent = '003399';
  } else if (templateId === 'executive') {
    accent = hexColor('#c9a84c', 'C9A84C');
  } else if (templateId === 'ats-plain') {
    accent = '000000';
  } else if (premium && premiumPalette) {
    accent = premiumPalette.accent;
  } else {
    accent = hexColor(cvData.meta?.colorScheme, '6C63FF');
  }

  const headingColor =
    templateId === 'executive'
      ? '1E2D4A'
      : templateId === 'ats-plain'
        ? '000000'
        : '1A1A2E';

  // ats-plain/academic have a template-defined Word-safe font regardless of
  // the user's chosen webfont — ats-plain wants Arial for parser safety,
  // academic wants Cambria to match its serif/dense identity.
  const bodyFont =
    templateId === 'ats-plain'
      ? 'Arial'
      : templateId === 'academic'
        ? 'Cambria'
        : mapFont(cvData.meta?.fontFamily);
  const headingFont = templateId === 'executive' ? 'Georgia' : bodyFont;

  const sidebarBg =
    premium && premiumPalette
      ? premiumPalette.bg
      : templateId === 'violet-edge'
        ? 'F3F0FF'
        : 'F8FAFC';

  const sidebarText =
    premium && premiumPalette ? premiumPalette.text : '475569';

  const photoAllowed =
    !cvData.sectionVisibility || cvData.sectionVisibility.photo !== false;

  // Columns, order and spacing people changed themselves; the template's own otherwise.
  const page = cvData.pageLayout ? resolvePageLayout(cvData, templateId) : null;
  const own = page?.canChangeColumns ? page : null;
  const layout = own ? (own.columns === 'one' ? 'single-column' : 'two-column') : cfg.layout;

  const showRatings =
    Boolean(cvData.showSkillProficiency) &&
    (cfg.showSkillBars || cfg.showsSkillRatingInCv);

  return {
    templateId,
    accent,
    headingColor: hexColor(headingColor, '1A1A2E'),
    bodyColor: '1A1A2E',
    mutedColor: '64748B',
    linkColor: accent,
    bodyFont,
    headingFont,
    sidebarBg,
    sidebarText,
    layout,
    sidebarSections: own ? own.side : (cfg.sidebarSections ?? []),
    showPhoto: Boolean(cfg.showPhoto && cvData.meta?.showPhoto && photoAllowed),
    showSkillBars: showRatings,
    skillDisplay: skillDisplayFor(templateId, { ...cfg, layout }, Boolean(cvData.showSkillProficiency)),
    experienceStyle: experienceStyleFor(templateId),
    educationDetail: cfg.educationDetail ?? 'basic',
    publicationStyle: cfg.publicationStyle ?? 'plain',
    labelOverrides: cfg.labelOverrides ?? {},
    minimalDecor: templateId === 'ats-plain' || templateId === 'minimal',
    nameAccent: templateId === 'executive' ? 'C9A84C' : undefined,
    sectionTitleUppercase: !premium && templateId !== 'europass',
    sidebarWidthPct: own?.columns !== 'one' && own ? own.sideWidth : templateId === 'violet-edge' ? 34 : 32,
    sidebarRight: own ? own.columns === 'right' : cfg.sidebarSide === 'right',
    contactAlign: own ? cvData.pageLayout?.contactAlign : undefined,
    spacing: { compact: 0.6, normal: 1, roomy: 1.5 }[page?.spacing ?? 'normal'],
    googleDocsCompat: Boolean(opts?.singleColumn),
    lists: { count: 0 },
  };
}
