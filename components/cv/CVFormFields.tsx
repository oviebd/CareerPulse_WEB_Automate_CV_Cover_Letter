'use client';

import { useMemo, useState } from 'react';
import { LayoutDashboard } from 'lucide-react';
import { DEFAULT_CV_ACCENT, cvAccentSwatchName } from '@/lib/cv-accent';
import { splitBulletText } from '@/lib/cv-bullets';
import { OngoingCheckbox } from '@/components/cv/OngoingCheckbox';
import { SectionIntro } from '@/components/cv/SectionIntro';
import { Tooltip } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs } from '@/components/ui/tabs';
import { Select } from '@/components/ui/select';
import type {
  AwardEntry,
  CertificationEntry,
  CustomSection,
  CVSectionVisibility,
  CVTemplate,
  EducationEntry,
  EntryLink,
  ExperienceEntry,
  LanguageEntry,
  ProfileLink,
  ProjectEntry,
  Publication,
  ReferralEntry,
  Research,
  SkillCategory,
  SubscriptionTier,
  Volunteer,
} from '@/types';
import { CVPhotoField } from '@/components/cv/CVPhotoField';
import { CVSectionVisibilityPanel } from '@/components/cv/CVSectionVisibilityPanel';
import { CVRewriteWithAIModal } from '@/components/cv/CVRewriteWithAIModal';
import { CvAtsPolishButton } from '@/components/cv/CvAtsPolishButton';
import { TemplateThumbnail } from '@/components/cv/TemplateThumbnail';
import { PremiumLabel } from '@/components/shared/PremiumLabel';
import { useRequirePremium } from '@/hooks/useRequirePremium';
import { cn, generateId, moveIndexInArray } from '@/lib/utils';
import { CV_FORM_CARD as FORM_CARD, CV_FORM_STACK, CV_FORM_GRID_GAP } from '@/lib/cv-editor-styles';
import { RemoveEntryButton } from '@/components/cv/RemoveEntryButton';
import { canUseTemplate } from '@/lib/subscription';
import {
  CV_FONT_OPTIONS,
  TEMPLATE_CONFIGS,
  VISIBLE_TEMPLATE_IDS,
} from '@/src/config/templateConfig';
import {
  CustomSectionsForm,
  InterestsSection,
  PublicationsSection,
  ResearchSection,
  VolunteerSection,
} from '@/components/cv/ExtendedCvSections';
import { ListReorderArrows } from '@/components/cv/ListReorderArrows';
import { SkillsEditor } from '@/components/cv/SkillsEditor';
import { templateCanShowSkillRatings } from '@/src/utils/templateSkillUi';

export type CVFormTab =
  | 'design'
  | 'photo'
  | 'header'
  | 'address'
  | 'summary'
  | 'experience'
  | 'education'
  | 'skills'
  | 'projects'
  | 'publications'
  | 'research'
  | 'languages'
  | 'certifications'
  | 'references'
  | 'awards'
  | 'volunteer'
  | 'interests'
  | 'custom';

const KNOWN_DEGREE_VALUES = [
  "Bachelor's",
  "Master's",
  'PhD',
  'Diploma',
  'Certificate',
] as const;

function isKnownDegree(value: string): boolean {
  return (KNOWN_DEGREE_VALUES as readonly string[]).includes(value);
}

const DEGREE_OPTIONS = [
  ...KNOWN_DEGREE_VALUES.map((value) => ({ value, label: value })),
  { value: 'Other', label: 'Other (custom)' },
];

const PROFICIENCY_OPTIONS = [
  { value: 'native', label: 'Native' },
  { value: 'fluent', label: 'Fluent' },
  { value: 'advanced', label: 'Advanced' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'basic', label: 'Basic' },
];

const SWATCHES = [DEFAULT_CV_ACCENT, '#00D4A8', '#2563EB', '#7c3aed', '#dc2626', '#0f172a', '#10b981', '#f59e0b'];

export type AiJobContext = {
  jobTitle?: string | null;
  companyName?: string | null;
  jobDescription?: string | null;
  keywords?: string[];
};

/** The job a CV is for, as background for AI suggestions. */
export function aiJobContextText(aiJobContext: AiJobContext | undefined): string {
  if (!aiJobContext) return '';
  const MAX_CHARS = 1200;
  const lines: string[] = [];
  if (aiJobContext.jobTitle) lines.push(`Job title: ${aiJobContext.jobTitle}`);
  if (aiJobContext.companyName) lines.push(`Company: ${aiJobContext.companyName}`);
  if (aiJobContext.keywords?.length) {
    const keywords = aiJobContext.keywords.slice(0, 20).join(', ');
    lines.push(`Target keywords: ${keywords}`);
  }
  if (aiJobContext.jobDescription) {
    const raw = aiJobContext.jobDescription.trim();
    lines.push(
      `Job description: ${
        raw.length > MAX_CHARS ? `${raw.slice(0, MAX_CHARS)}...` : raw
      }`
    );
  }
  return lines.join('\n');
}

type Props = {
  tab: CVFormTab;
  onTabChange: (id: string) => void;
  full_name: string;
  onFullName: (v: string) => void;
  professional_title: string;
  onProfessionalTitle: (v: string) => void;
  email: string;
  onEmail: (v: string) => void;
  phone: string;
  onPhone: (v: string) => void;
  location: string;
  onLocation: (v: string) => void;
  linkedin_url: string;
  onLinkedinUrl: (v: string) => void;
  github_url: string;
  onGithubUrl: (v: string) => void;
  links: ProfileLink[];
  onLinksChange: (v: ProfileLink[]) => void;
  address: string;
  onAddress: (v: string) => void;
  photo_url: string;
  onPhotoUrl: (v: string | null) => void;
  date_of_birth?: string;
  onDateOfBirth?: (v: string) => void;
  nationality?: string;
  onNationality?: (v: string) => void;
  summary: string;
  onSummary: (v: string) => void;
  sectionVisibility: CVSectionVisibility | undefined;
  onSectionVisibilityChange: (next: CVSectionVisibility) => void;
  experience: ExperienceEntry[];
  onExperienceChange: (next: ExperienceEntry[]) => void;
  education: EducationEntry[];
  onEducationChange: (next: EducationEntry[]) => void;
  skills: SkillCategory[];
  onSkillsChange: (next: SkillCategory[]) => void;
  showSkillProficiency?: boolean;
  onShowSkillProficiencyChange?: (show: boolean) => void;
  projects: ProjectEntry[];
  onProjectsChange: (next: ProjectEntry[]) => void;
  languages: LanguageEntry[];
  onLanguagesChange: (next: LanguageEntry[]) => void;
  certifications: CertificationEntry[];
  onCertificationsChange: (next: CertificationEntry[]) => void;
  referrals: ReferralEntry[];
  onReferralsChange: (next: ReferralEntry[]) => void;
  awards: AwardEntry[];
  onAwardsChange: (next: AwardEntry[]) => void;
  publications: Publication[];
  onPublicationsChange: (next: Publication[]) => void;
  research: Research[];
  onResearchChange: (next: Research[]) => void;
  volunteer: Volunteer[];
  onVolunteerChange: (next: Volunteer[]) => void;
  interestsText: string;
  onInterestsTextChange: (v: string) => void;
  custom: CustomSection[];
  onCustomChange: (next: CustomSection[]) => void;
  /** Used to lock premium templates in the design picker. Defaults to free. */
  userTier?: SubscriptionTier;
  hiddenTabs?: CVFormTab[];
  /** When true, horizontal tab pills are hidden (e.g. when using a side nav). */
  hideTabBar?: boolean;
  /** When true, the CVSectionVisibilityPanel is omitted. */
  hideVisibilityPanel?: boolean;
  highlightedKeywords?: string[];
  /** Job-specific context injected into "Rewrite with AI" requests. */
  aiJobContext?: AiJobContext;
  atsBySection?: Record<string, { score: number; suggestions: string[] }>;
  hideIntro?: boolean;
  templates?: CVTemplate[];
  selectedTemplateId?: string;
  onTemplateChange?: (id: string) => void;
  accent?: string;
  onAccentChange?: (color: string) => void;
  fontFamily?: string;
  onFontFamilyChange?: (font: string) => void;
  /** Guest (or unauthenticated) users must sign in before AI rewrites. */
  onRequireAiAuth?: () => void;
};

function keywordMatchesText(text: string, keyword: string): boolean {
  if (!text.trim() || !keyword.trim()) return false;
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(escaped, 'i').test(text);
}

function HighlightedText({ text, keywords }: { text: string; keywords: string[] }) {
  if (!keywords.length || !text) return <>{text}</>;
  const pattern = keywords
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');
  const regex = new RegExp(`(${pattern})`, 'gi');
  const parts = text.split(regex);
  return (
    <>
      {parts.map((part, i) =>
        regex.test(part) ? (
          <mark
            key={i}
            className="rounded-sm bg-[var(--color-accent-mint)] px-0.5 text-white"
          >
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}

const TAB_DEFS: { id: CVFormTab; label: string }[] = [
  { id: 'design', label: 'Layout & style' },
  { id: 'photo', label: 'Photo' },
  { id: 'header', label: 'Header' },
  { id: 'address', label: 'Address' },
  { id: 'summary', label: 'Summary' },
  { id: 'experience', label: 'Experience' },
  { id: 'education', label: 'Education' },
  { id: 'skills', label: 'Skills' },
  { id: 'projects', label: 'Projects' },
  { id: 'publications', label: 'Publications' },
  { id: 'research', label: 'Research' },
  { id: 'languages', label: 'Languages' },
  { id: 'certifications', label: 'Certifications' },
  { id: 'references', label: 'References' },
  { id: 'awards', label: 'Awards' },
  { id: 'volunteer', label: 'Volunteering' },
  { id: 'interests', label: 'Interests' },
  { id: 'custom', label: 'Custom sections' },
];

export function CVFormFields(props: Props) {
  const {
    tab,
    onTabChange,
    full_name,
    onFullName,
    professional_title,
    onProfessionalTitle,
    email,
    onEmail,
    phone,
    onPhone,
    location,
    onLocation,
    linkedin_url,
    onLinkedinUrl,
    github_url,
    onGithubUrl,
    links,
    onLinksChange,
    address,
    onAddress,
    photo_url,
    onPhotoUrl,
    date_of_birth,
    onDateOfBirth,
    nationality,
    onNationality,
    summary,
    onSummary,
    sectionVisibility,
    onSectionVisibilityChange,
    experience,
    onExperienceChange,
    education,
    onEducationChange,
    skills,
    onSkillsChange,
    showSkillProficiency = false,
    onShowSkillProficiencyChange,
    projects,
    onProjectsChange,
    languages,
    onLanguagesChange,
    certifications,
    onCertificationsChange,
    referrals,
    onReferralsChange,
    awards,
    onAwardsChange,
    publications,
    onPublicationsChange,
    research,
    onResearchChange,
    volunteer,
    onVolunteerChange,
    interestsText,
    onInterestsTextChange,
    custom,
    onCustomChange,
    userTier = 'free',
    hiddenTabs,
    hideTabBar,
    hideVisibilityPanel,
    highlightedKeywords,
    aiJobContext,
    atsBySection,
    hideIntro = false,
    templates = [],
    selectedTemplateId,
    onTemplateChange,
    accent = DEFAULT_CV_ACCENT,
    onAccentChange,
    fontFamily = 'Inter',
    onFontFamilyChange,
    onRequireAiAuth,
  } = props;

  const { openGoPremium } = useRequirePremium();

  const visibleTabs = hiddenTabs
    ? TAB_DEFS.filter((t) => !hiddenTabs.includes(t.id))
    : TAB_DEFS;
  const kw = highlightedKeywords ?? [];
  const jobContextText = useMemo(() => aiJobContextText(aiJobContext), [aiJobContext]);

  const mergeExtraContext = (fieldExtraContext?: string) => {
    const pieces = [jobContextText, fieldExtraContext?.trim() ?? ''].filter(Boolean);
    return pieces.join('\n');
  };
  const atsSectionKeyByTab: Partial<Record<CVFormTab, string>> = {
    photo: 'header',
    header: 'header',
    address: 'header',
    summary: 'summary',
    experience: 'experience',
    education: 'education',
    skills: 'skills',
    projects: 'projects',
  };
  const activeAtsSectionKey = atsSectionKeyByTab[tab];
  const activeAts = activeAtsSectionKey ? atsBySection?.[activeAtsSectionKey] : undefined;
  const [rewriteTarget, setRewriteTarget] = useState<{
    section: string;
    inputLabel: string;
    sourceText: string;
    extraContext?: string;
    onApply: (value: string) => void;
  } | null>(null);

  const showSkillRatingUi = useMemo(
    () =>
      showSkillProficiency && templateCanShowSkillRatings(selectedTemplateId),
    [selectedTemplateId, showSkillProficiency]
  );

  return (
    <div className={CV_FORM_STACK}>
      {!hideVisibilityPanel && (
        <div className={FORM_CARD}>
          <CVSectionVisibilityPanel
            visibility={sectionVisibility}
            onChange={onSectionVisibilityChange}
          />
        </div>
      )}
      {hideTabBar ? null : <Tabs value={tab} onChange={onTabChange} tabs={visibleTabs} />}
      <div className="pt-4">
        {activeAts ? (
          <div className="mb-4 rounded-xl border border-[var(--color-primary-200)]/40 bg-[var(--color-primary-100)]/50 p-4 shadow-sm backdrop-blur-sm">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-primary-400)]">
                ATS suggestion
              </p>
              <span className="rounded-badge border border-[var(--color-primary-200)] bg-[var(--color-primary-100)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--color-primary-400)]">
                {activeAts.score}/100
              </span>
            </div>
            {activeAts.suggestions.length > 0 ? (
              <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-[var(--color-text-primary)]">
                {activeAts.suggestions.slice(0, 3).map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-[var(--color-muted)]">This section is already ATS-friendly.</p>
            )}
          </div>
        ) : null}

        {hideIntro ? null : <SectionIntro tab={tab} />}

        {tab === 'design' ? (
          <div className="space-y-6">
            {/* Header */}
            <div className={cn("mb-6 flex items-center gap-3", FORM_CARD)}>
              <div className="rounded-xl bg-[var(--color-primary-100)] p-2.5 text-[var(--color-primary-400)]">
                <LayoutDashboard className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">Layout & style</h2>
                <p className="text-sm text-[var(--color-muted)]">
                  Changes show instantly in the live preview.
                </p>
              </div>
            </div>

            {/* Template Selection — full catalog (8); DB row supplies tier locks & labels when present */}
            <div className={FORM_CARD}>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-primary)]">
                Choose a layout
              </p>
              <p className="mb-4 text-xs text-[var(--color-muted)]">
                The live preview on the right updates as soon as you pick one.
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {VISIBLE_TEMPLATE_IDS.map((tid) => {
                  const cfg = TEMPLATE_CONFIGS[tid];
                  const row = templates.find((t) => t.id === tid);
                  const name = row?.name ?? cfg.label;
                  const targetLabel = cfg.targetUsers;
                  const swatchColor = cfg.templateAccent ?? accent;
                  const tiers = row?.available_tiers ?? ['free', 'pro'];
                  const allowed = canUseTemplate(tiers, userTier);
                  const selected = selectedTemplateId === tid;
                  return (
                    <button
                      key={tid}
                      type="button"
                      aria-pressed={selected}
                      aria-label={`${name} layout${selected ? ', in use' : ''}`}
                      onClick={() => {
                        if (!allowed) {
                          openGoPremium('template');
                          return;
                        }
                        onTemplateChange?.(tid);
                      }}
                      className={cn(
                        'group relative aspect-[3/4] overflow-hidden rounded-xl border-2 transition-all duration-300',
                        selected
                          ? 'border-[var(--color-primary-400)] shadow-lg shadow-[var(--color-primary-400)]/20'
                          : 'border-[var(--color-border)] hover:border-[var(--color-border-hover)]'
                      )}
                    >
                      <TemplateThumbnail
                        templateId={tid}
                        accent={swatchColor}
                        name={name}
                        className="absolute inset-0 h-full w-full grayscale-[0.1] opacity-90 transition-all duration-500 group-hover:scale-110 group-hover:grayscale-0 group-hover:opacity-100"
                      />
                      <span
                        className="absolute left-2 top-2 z-20 h-2.5 w-2.5 rounded-full border border-white/40 shadow-sm"
                        style={{ backgroundColor: swatchColor }}
                        title="Accent"
                        aria-hidden
                      />
                      <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/85 via-black/10 to-transparent p-3 transition-opacity duration-300 group-hover:from-black/90">
                        <p
                          className={cn(
                            'text-[10px] font-bold uppercase tracking-widest transition-colors',
                            selected
                              ? 'text-[var(--color-primary-400)]'
                              : 'text-white'
                          )}
                        >
                          {name}
                        </p>
                        <p className="line-clamp-2 text-[8px] text-white/80">{targetLabel}</p>
                      </div>
                      {!allowed ? (
                        <span className="absolute left-2 top-2 z-20">
                          <PremiumLabel />
                        </span>
                      ) : null}
                      {selected ? (
                        <div className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-[var(--color-primary-400)] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
                          In use
                        </div>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Typography & Color */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className={FORM_CARD}>
                <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                  Accent color
                </p>
                <p className="mb-3 text-xs text-[var(--color-muted)]">
                  Heading and highlight color on the CV.
                </p>
                <div className="flex flex-wrap gap-2.5">
                  {SWATCHES.map((color) => {
                    const name = cvAccentSwatchName(color);
                    return (
                      <Tooltip key={color} content={`${name} — heading and highlight color on the CV.`}>
                        <button
                          type="button"
                          aria-label={`${name} accent`}
                          aria-pressed={accent === color}
                          className={cn(
                            'h-9 w-9 rounded-full ring-2 ring-offset-2 ring-offset-[var(--color-background)] transition-all duration-300 transform hover:scale-110',
                            accent === color ? 'ring-[var(--color-primary-400)]' : 'ring-transparent'
                          )}
                          style={{ backgroundColor: color }}
                          onClick={() => onAccentChange?.(color)}
                        />
                      </Tooltip>
                    );
                  })}
                </div>
              </div>

              <div className={FORM_CARD}>
                <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                  Typography
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {CV_FONT_OPTIONS.map((font) => (
                    <Tooltip key={font} content="Body and heading font on the CV." className="w-full">
                      <button
                        type="button"
                        onClick={() => onFontFamilyChange?.(font)}
                        aria-pressed={fontFamily === font}
                        className={cn(
                          'w-full rounded-xl border px-3 py-2.5 text-sm transition-all duration-200',
                          fontFamily === font
                            ? 'border-[var(--color-primary-400)]/50 bg-[var(--color-primary-100)]/40 font-semibold text-[var(--color-text-primary)]'
                            : 'border-[var(--color-border)] text-[var(--color-muted)] hover:border-[var(--color-border-hover)] hover:text-[var(--color-text-primary)]'
                        )}
                        style={{ fontFamily: font }}
                      >
                        {font}
                      </button>
                    </Tooltip>
                  ))}
                </div>
              </div>
            </div>

            <div className={FORM_CARD}>
               <p className="mb-2 text-sm font-medium text-[var(--color-text-primary)]">Pro Tip</p>
               <p className="text-sm text-[var(--color-muted)]">
                 Use the switches next to each section in the sidebar to hide blocks from your PDF and preview. Your data stays in the editor and you can turn sections back on anytime.
               </p>
            </div>
          </div>
        ) : null}

        {tab === 'photo' ? (
          <div className={cn('space-y-4', FORM_CARD)}>
            <CVPhotoField photoUrl={photo_url} onPhotoUrl={onPhotoUrl} />
          </div>
        ) : null}

        {tab === 'header' ? (
          <div className={cn(CV_FORM_STACK, FORM_CARD)}>
            <div className={cn('grid sm:grid-cols-2', CV_FORM_GRID_GAP)}>
              <Input label="Your full name" value={full_name} onChange={(e) => onFullName(e.target.value)} />
              <Input
                label="Job title or headline"
                placeholder="e.g. Marketing graduate"
                value={professional_title}
                onChange={(e) => onProfessionalTitle(e.target.value)}
              />
              <Input label="Email address" type="email" value={email} onChange={(e) => onEmail(e.target.value)} />
              <Input label="Phone number" placeholder="e.g. +44 7700 900000" value={phone} onChange={(e) => onPhone(e.target.value)} />
              <Input
                label="City or region"
                placeholder="e.g. London, UK"
                value={location}
                onChange={(e) => onLocation(e.target.value)}
                helperText="Shown in the header. Use Address for a street address."
              />
              <Input
                label="LinkedIn URL"
                value={linkedin_url}
                onChange={(e) => onLinkedinUrl(e.target.value)}
              />
              <Input
                label="GitHub URL"
                value={github_url}
                onChange={(e) => onGithubUrl(e.target.value)}
              />
              {selectedTemplateId === 'europass' && (
                <>
                  <Input
                    label="Date of birth (Europass)"
                    placeholder="e.g. 1990-06-15"
                    value={date_of_birth ?? ''}
                    onChange={(e) => onDateOfBirth?.(e.target.value)}
                  />
                  <Input
                    label="Nationality (Europass)"
                    placeholder="e.g. French"
                    value={nationality ?? ''}
                    onChange={(e) => onNationality?.(e.target.value)}
                  />
                </>
              )}
            </div>
            <div className="col-span-2">
              <p className="mb-2 text-sm font-medium text-[var(--color-text-primary)]">Additional links</p>
              <p className="mb-3 text-xs text-[var(--color-muted)]">Portfolio, website, Behance, Dribbble, blog, Twitter/X, etc. — any links beyond LinkedIn &amp; GitHub.</p>
              <div className="space-y-2">
                {links.map((link, li) => (
                  <div key={link.id} className="flex items-end gap-2">
                    <Input
                      label={li === 0 ? 'Label' : undefined}
                      placeholder="e.g. Portfolio, Behance…"
                      value={link.label}
                      onChange={(e) => {
                        const next = [...links];
                        next[li] = { ...link, label: e.target.value };
                        onLinksChange(next);
                      }}
                      className="w-36 shrink-0"
                    />
                    <Input
                      label={li === 0 ? 'URL' : undefined}
                      placeholder="https://…"
                      value={link.url}
                      onChange={(e) => {
                        const next = [...links];
                        next[li] = { ...link, url: e.target.value };
                        onLinksChange(next);
                      }}
                      className="min-w-0 flex-1"
                    />
                    <RemoveEntryButton
                      itemLabel="this link"
                      className="mb-0.5 shrink-0"
                      onConfirm={() => onLinksChange(links.filter((_, j) => j !== li))}
                    />
                  </div>
                ))}
              </div>
              <Button
                variant="secondary"
                size="sm"
                className="mt-2"
                onClick={() =>
                  onLinksChange([
                    ...links,
                    { id: generateId(), label: '', url: '' },
                  ])
                }
              >
                + Add link
              </Button>
            </div>
          </div>
        ) : null}

        {tab === 'address' ? (
          <div className={cn('space-y-4', FORM_CARD)}>
            <Textarea
              label="Full address (optional)"
              value={address}
              onChange={(e) => onAddress(e.target.value)}
              placeholder="Street, city, postal code, country"
            />
            <p className="-mt-2 text-xs text-[var(--color-muted)]">
              Full postal address. Turn this section off in the sidebar if you only want city in the header.
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <CvAtsPolishButton onAuthRequired={onRequireAiAuth}
                disabled={!address?.trim()}
                onClick={() =>
                  setRewriteTarget({
                    section: 'Address',
                    inputLabel: 'Full address',
                    sourceText: address ?? '',
                    extraContext: mergeExtraContext(),
                    onApply: onAddress,
                  })
                }
              />
            </div>
          </div>
        ) : null}

        {tab === 'summary' ? (
          <div className={cn(CV_FORM_STACK, FORM_CARD)}>
            <Textarea
              className="min-h-[140px]"
              label="About you"
              placeholder="A short intro about who you are and what you're looking for…"
              maxLength={2000}
              value={summary}
              onChange={(e) => onSummary(e.target.value)}
            />
            <div className="flex flex-wrap justify-end gap-2">
              <CvAtsPolishButton onAuthRequired={onRequireAiAuth}
                disabled={!summary?.trim()}
                onClick={() =>
                  setRewriteTarget({
                    section: 'Summary',
                    inputLabel: 'Summary',
                    sourceText: summary ?? '',
                    extraContext: mergeExtraContext(),
                    onApply: onSummary,
                  })
                }
              />
            </div>
            {kw.length > 0 && summary && (
              <div className="rounded-btn border border-[var(--color-accent-gold)]/25 bg-[var(--color-accent-gold)]/10 p-3">
                <span className="text-[10px] font-medium uppercase tracking-wide text-[var(--color-accent-gold)]">
                  Keyword check
                </span>
                <p className="mt-1 text-xs text-[var(--color-muted)]">
                  Words from the job description found in your summary:
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {kw.map((k) => {
                    const matched = keywordMatchesText(summary, k);
                    return (
                      <span
                        key={k}
                        className={cn(
                          'rounded-badge border px-2 py-0.5 text-xs font-medium',
                          matched
                            ? 'border-[var(--color-accent-mint)]/40 bg-[var(--color-accent-mint)]/15 text-[var(--color-accent-mint)]'
                            : 'border-[var(--color-border)] bg-[var(--color-control-bg)] text-[var(--color-muted)]'
                        )}
                      >
                        {k}
                        {matched ? ' ✓' : ''}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : null}

        {tab === 'experience' ? (
          <div className={CV_FORM_STACK}>
            {experience.map((ex, i) => (
              <div key={ex.id} className={FORM_CARD}>
                <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--color-border)] pb-2">
                  <span className="text-xs font-medium text-[var(--color-muted)]">Position {i + 1}</span>
                  <ListReorderArrows
                    index={i}
                    length={experience.length}
                    onMove={(from, to) => onExperienceChange(moveIndexInArray(experience, from, to))}
                  />
                </div>
                <div className={cn('grid sm:grid-cols-2', CV_FORM_GRID_GAP)}>
                  <Input
                    label="Job title"
                    placeholder="e.g. Sales assistant"
                    value={ex.title}
                    onChange={(e) => {
                      const n = [...experience];
                      n[i] = { ...ex, title: e.target.value };
                      onExperienceChange(n);
                    }}
                  />
                  <Input
                    label="Company or organisation"
                    value={ex.company}
                    onChange={(e) => {
                      const n = [...experience];
                      n[i] = { ...ex, company: e.target.value };
                      onExperienceChange(n);
                    }}
                  />
                  <Input
                    label="Location (optional)"
                    placeholder="e.g. Manchester"
                    value={ex.location ?? ''}
                    onChange={(e) => {
                      const n = [...experience];
                      n[i] = { ...ex, location: e.target.value };
                      onExperienceChange(n);
                    }}
                  />
                  <Input
                    label="When did you start?"
                    type="month"
                    value={ex.start_date?.slice(0, 7) ?? ''}
                    onChange={(e) => {
                      const n = [...experience];
                      n[i] = { ...ex, start_date: e.target.value };
                      onExperienceChange(n);
                    }}
                  />
                  <Input
                    label="When did you finish?"
                    type="month"
                    value={ex.end_date?.slice(0, 7) ?? ''}
                    disabled={ex.is_current}
                    onChange={(e) => {
                      const n = [...experience];
                      n[i] = { ...ex, end_date: e.target.value || null };
                      onExperienceChange(n);
                    }}
                  />
                </div>
                <OngoingCheckbox
                  label="I currently work here"
                  checked={ex.is_current}
                  onChange={(on) => {
                    const n = [...experience];
                    n[i] = { ...ex, is_current: on, end_date: on ? null : ex.end_date };
                    onExperienceChange(n);
                  }}
                />
                <Textarea
                  className="mt-3"
                  label="What did you do in this role? (optional)"
                  placeholder="Brief overview of your responsibilities…"
                  value={ex.description ?? ''}
                  onChange={(e) => {
                    const n = [...experience];
                    n[i] = { ...ex, description: e.target.value || null };
                    onExperienceChange(n);
                  }}
                />
                <div className="mt-2 flex flex-wrap justify-end gap-2">
                  <CvAtsPolishButton onAuthRequired={onRequireAiAuth}
                    disabled={!(ex.description ?? '').trim()}
                    onClick={() =>
                      setRewriteTarget({
                        section: 'Experience',
                        inputLabel: `${ex.title || 'Role'} description`,
                        sourceText: ex.description ?? '',
                        extraContext: mergeExtraContext(`Company: ${ex.company || 'N/A'}`),
                        onApply: (value) => {
                          const n = [...experience];
                          n[i] = { ...ex, description: value || null };
                          onExperienceChange(n);
                        },
                      })
                    }
                  />
                </div>
                <div className="mt-3 space-y-2">
                  <p className="text-sm font-medium text-[var(--color-text-primary)]">Bullets</p>
                  {ex.bullets.map((bullet, bi) => (
                    <div
                      key={`${ex.id}-bullet-${bi}`}
                      className="rounded-lg border border-[var(--color-border)] p-2"
                    >
                      <Input
                        label={`Bullet ${bi + 1}`}
                        value={bullet}
                        onChange={(e) => {
                          const n = [...experience];
                          const nextBullets = [...(ex.bullets ?? [])];
                          nextBullets[bi] = e.target.value;
                          n[i] = { ...ex, bullets: nextBullets };
                          onExperienceChange(n);
                        }}
                        onPaste={(e) => {
                          // A one-line field would run a pasted list together.
                          const lines = splitBulletText(e.clipboardData.getData('text/plain'));
                          if (lines.length < 2) return;
                          e.preventDefault();
                          const { selectionStart, selectionEnd } = e.currentTarget;
                          const before = bullet.slice(0, selectionStart ?? bullet.length);
                          const after = bullet.slice(selectionEnd ?? bullet.length);
                          lines[0] = before + lines[0];
                          lines[lines.length - 1] += after;
                          const n = [...experience];
                          const nextBullets = [...(ex.bullets ?? [])];
                          nextBullets.splice(bi, 1, ...lines);
                          n[i] = { ...ex, bullets: nextBullets };
                          onExperienceChange(n);
                        }}
                      />
                      <div className="mt-2 flex flex-wrap justify-end gap-2">
                        <CvAtsPolishButton onAuthRequired={onRequireAiAuth}
                          disabled={!bullet.trim()}
                          onClick={() =>
                            setRewriteTarget({
                              section: 'Experience',
                              inputLabel: `${ex.title || 'Role'} bullet ${bi + 1}`,
                              sourceText: bullet,
                              extraContext: mergeExtraContext(`Company: ${ex.company || 'N/A'}`),
                              onApply: (value) => {
                                const n = [...experience];
                                const nextBullets = [...(ex.bullets ?? [])];
                                nextBullets[bi] = value;
                                n[i] = { ...ex, bullets: nextBullets };
                                onExperienceChange(n);
                              },
                            })
                          }
                        />
                        <RemoveEntryButton
                          itemLabel="this bullet"
                          onConfirm={() => {
                            const n = [...experience];
                            const nextBullets = (ex.bullets ?? []).filter((_, idx) => idx !== bi);
                            n[i] = { ...ex, bullets: nextBullets };
                            onExperienceChange(n);
                          }}
                        />
                      </div>
                    </div>
                  ))}
                  <div className="flex justify-end">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={(ex.bullets ?? []).length >= 8}
                      onClick={() => {
                        const n = [...experience];
                        const nextBullets = [...(ex.bullets ?? []), ''];
                        n[i] = { ...ex, bullets: nextBullets.slice(0, 8) };
                        onExperienceChange(n);
                      }}
                    >
                      + Add bullet
                    </Button>
                  </div>
                </div>
                {kw.length > 0 && ex.bullets.length > 0 && (
                  <div className="mt-2 space-y-1 rounded-btn border border-[var(--color-accent-gold)]/25 bg-[var(--color-accent-gold)]/10 p-2">
                    <span className="text-[10px] font-medium uppercase tracking-wide text-[var(--color-accent-gold)]">Preview with highlights</span>
                    <ul className="list-inside list-disc space-y-0.5 text-sm text-[var(--color-text-primary)]">
                      {ex.bullets.map((b, bi) => (
                        <li key={bi}>
                          <HighlightedText text={b} keywords={kw} />
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <RemoveEntryButton
                  itemLabel={`position ${i + 1}`}
                  className="mt-2"
                  onConfirm={() => onExperienceChange(experience.filter((_, j) => j !== i))}
                />
              </div>
            ))}
            <Button
              variant="secondary"
              onClick={() =>
                onExperienceChange([
                  ...experience,
                  {
                    id: generateId(),
                    company: '',
                    title: '',
                    location: '',
                    start_date: '',
                    end_date: null,
                    is_current: false,
                    bullets: [],
                    description: null,
                  },
                ])
              }
            >
              Add experience
            </Button>
          </div>
        ) : null}

        {tab === 'education' ? (
          <div className={CV_FORM_STACK}>
            {education.map((ed, i) => (
              <div key={ed.id} className={FORM_CARD}>
                <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--color-border)] pb-2">
                  <span className="text-xs font-medium text-[var(--color-muted)]">Education {i + 1}</span>
                  <ListReorderArrows
                    index={i}
                    length={education.length}
                    onMove={(from, to) => onEducationChange(moveIndexInArray(education, from, to))}
                  />
                </div>
                <div className={cn('grid sm:grid-cols-2', CV_FORM_GRID_GAP)}>
                  <Input
                    className="sm:col-span-2"
                    label="School, college, or university"
                    value={ed.institution}
                    onChange={(e) => {
                      const n = [...education];
                      n[i] = { ...ed, institution: e.target.value };
                      onEducationChange(n);
                    }}
                  />
                  <Select
                    label="Degree"
                    value={isKnownDegree(ed.degree) ? ed.degree : 'Other'}
                    options={DEGREE_OPTIONS}
                    onChange={(e) => {
                      const next = e.target.value;
                      const n = [...education];
                      n[i] = {
                        ...ed,
                        degree: next === 'Other' ? '' : next,
                      };
                      onEducationChange(n);
                    }}
                  />
                  <Input
                    label="Subject or major"
                    placeholder="e.g. Computer science"
                    value={ed.field_of_study ?? ''}
                    onChange={(e) => {
                      const n = [...education];
                      n[i] = { ...ed, field_of_study: e.target.value };
                      onEducationChange(n);
                    }}
                  />
                  {!isKnownDegree(ed.degree) ? (
                    <Input
                      className="sm:col-span-2"
                      label="Custom degree"
                      placeholder="e.g. Associate of Arts"
                      value={ed.degree === 'Other' ? '' : ed.degree}
                      onChange={(e) => {
                        const n = [...education];
                        n[i] = { ...ed, degree: e.target.value };
                        onEducationChange(n);
                      }}
                    />
                  ) : null}
                  <Input
                    label="When did you start?"
                    type="month"
                    value={ed.start_date?.slice(0, 7) ?? ''}
                    onChange={(e) => {
                      const n = [...education];
                      n[i] = { ...ed, start_date: e.target.value };
                      onEducationChange(n);
                    }}
                  />
                  <Input
                    label="When did you finish?"
                    type="month"
                    value={ed.end_date?.slice(0, 7) ?? ''}
                    disabled={Boolean(ed.is_current)}
                    onChange={(e) => {
                      const n = [...education];
                      n[i] = { ...ed, end_date: e.target.value || null };
                      onEducationChange(n);
                    }}
                  />
                  <Input
                    label="GPA (optional)"
                    value={ed.gpa ?? ''}
                    onChange={(e) => {
                      const n = [...education];
                      n[i] = { ...ed, gpa: e.target.value || null };
                      onEducationChange(n);
                    }}
                  />
                </div>
                <OngoingCheckbox
                  label="I'm still studying here"
                  checked={Boolean(ed.is_current)}
                  onChange={(on) => {
                    const n = [...education];
                    n[i] = { ...ed, is_current: on, end_date: on ? null : ed.end_date };
                    onEducationChange(n);
                  }}
                />
                <Textarea
                  className="mt-3"
                  label="Notes (optional)"
                  value={ed.description ?? ''}
                  onChange={(e) => {
                    const n = [...education];
                    n[i] = { ...ed, description: e.target.value || null };
                    onEducationChange(n);
                  }}
                />
                <div className="mt-2 flex flex-wrap justify-end gap-2">
                  <CvAtsPolishButton onAuthRequired={onRequireAiAuth}
                    disabled={!(ed.description ?? '').trim()}
                    onClick={() =>
                      setRewriteTarget({
                        section: 'Education',
                        inputLabel: `${ed.institution || 'Education'} notes`,
                        sourceText: ed.description ?? '',
                        extraContext: mergeExtraContext(),
                        onApply: (value) => {
                          const n = [...education];
                          n[i] = { ...ed, description: value || null };
                          onEducationChange(n);
                        },
                      })
                    }
                  />
                </div>
                <RemoveEntryButton
                  itemLabel={`education entry ${i + 1}`}
                  className="mt-2"
                  onConfirm={() => onEducationChange(education.filter((_, j) => j !== i))}
                />
              </div>
            ))}
            <Button
              variant="secondary"
              onClick={() =>
                onEducationChange([
                  ...education,
                  {
                    id: generateId(),
                    institution: '',
                    degree: "Bachelor's",
                    field_of_study: '',
                    start_date: '',
                    end_date: null,
                    gpa: null,
                    description: null,
                  },
                ])
              }
            >
              Add education
            </Button>
          </div>
        ) : null}

        {tab === 'skills' ? (
          <div className="space-y-4">
            <p className="text-sm text-[var(--color-muted)]">
              Group skills by category and add them to your CV.
            </p>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-[var(--color-text-secondary)]">
              <input
                type="checkbox"
                checked={showSkillProficiency}
                onChange={(e) => onShowSkillProficiencyChange?.(e.target.checked)}
                className="rounded border-[var(--color-border)]"
              />
              Show skill proficiency (1–5 ratings)
            </label>
            <SkillsEditor
              skills={skills}
              onChange={onSkillsChange}
              showRatingControls={showSkillRatingUi}
            />
            {kw.length > 0 &&
              skills.some((g) => g.items.length > 0) && (
                <div className="flex flex-wrap gap-1.5 rounded-lg border border-[var(--color-accent-gold)]/25 bg-[var(--color-accent-gold)]/10 p-3">
                  <span className="mr-1 text-xs font-medium text-[var(--color-accent-gold)]">
                    Keyword match:
                  </span>
                  {skills.flatMap((g) => g.items).map((it) => {
                    const skill = it.name;
                    const isHighlighted = kw.some((k) =>
                      skill.toLowerCase().includes(k.toLowerCase())
                    );
                    return (
                      <span
                        key={it.id}
                        className={
                          isHighlighted
                            ? 'rounded-badge border border-[var(--color-accent-gold)]/40 bg-[var(--color-accent-gold)]/20 px-2 py-0.5 text-xs font-medium text-[var(--color-accent-gold)]'
                            : 'rounded-badge border border-[var(--color-border)] bg-[var(--color-control-bg)] px-2 py-0.5 text-xs text-[var(--color-muted)]'
                        }
                      >
                        {skill}
                      </span>
                    );
                  })}
                </div>
              )}
          </div>
        ) : null}

        {tab === 'projects' ? (
          <div className={CV_FORM_STACK}>
            {projects.map((p, i) => (
              <div key={p.id} className={FORM_CARD}>
                <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--color-border)] pb-2">
                  <span className="text-xs font-medium text-[var(--color-muted)]">Project {i + 1}</span>
                  <ListReorderArrows
                    index={i}
                    length={projects.length}
                    onMove={(from, to) => onProjectsChange(moveIndexInArray(projects, from, to))}
                  />
                </div>
                <Input
                  label="Project name"
                  value={p.name}
                  onChange={(e) => {
                    const n = [...projects];
                    n[i] = { ...p, name: e.target.value };
                    onProjectsChange(n);
                  }}
                />
                <Textarea
                  className="mt-3"
                  label="Description"
                  value={p.description ?? ''}
                  onChange={(e) => {
                    const n = [...projects];
                    n[i] = { ...p, description: e.target.value };
                    onProjectsChange(n);
                  }}
                />
                <div className="mt-2 flex flex-wrap justify-end gap-2">
                  <CvAtsPolishButton onAuthRequired={onRequireAiAuth}
                    disabled={!(p.description ?? '').trim()}
                    onClick={() =>
                      setRewriteTarget({
                        section: 'Projects',
                        inputLabel: `${p.name || 'Project'} description`,
                        sourceText: p.description ?? '',
                        extraContext: mergeExtraContext(),
                        onApply: (value) => {
                          const n = [...projects];
                          n[i] = { ...p, description: value };
                          onProjectsChange(n);
                        },
                      })
                    }
                  />
                </div>
                <Textarea
                  className="mt-3 min-h-[88px]"
                  label="What tools did you use?"
                  placeholder={'One per line, e.g.\nReact\nFigma\nPython'}
                  value={(p.tech_stack ?? []).join('\n')}
                  onChange={(e) => {
                    const n = [...projects];
                    n[i] = {
                      ...p,
                      tech_stack: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
                    };
                    onProjectsChange(n);
                  }}
                />
                <div className="mt-2 flex flex-wrap justify-end gap-2">
                  <CvAtsPolishButton onAuthRequired={onRequireAiAuth}
                    disabled={!(p.tech_stack ?? []).join('\n').trim()}
                    onClick={() =>
                      setRewriteTarget({
                        section: 'Projects',
                        inputLabel: `${p.name || 'Project'} tech stack (one per line)`,
                        sourceText: (p.tech_stack ?? []).join('\n'),
                        extraContext: mergeExtraContext(),
                        onApply: (value) => {
                          const n = [...projects];
                          n[i] = {
                            ...p,
                            tech_stack: value
                              .split('\n')
                              .map((s) => s.trim())
                              .filter(Boolean),
                          };
                          onProjectsChange(n);
                        },
                      })
                    }
                  />
                </div>
                <div className={cn('mt-3 grid sm:grid-cols-2', CV_FORM_GRID_GAP)}>
                  <Input
                    label="When did you start?"
                    type="month"
                    value={p.start_date?.slice(0, 7) ?? ''}
                    onChange={(e) => {
                      const n = [...projects];
                      n[i] = { ...p, start_date: e.target.value || null };
                      onProjectsChange(n);
                    }}
                  />
                  <Input
                    label="When did you finish?"
                    type="month"
                    value={p.end_date?.slice(0, 7) ?? ''}
                    disabled={Boolean(p.is_current)}
                    onChange={(e) => {
                      const n = [...projects];
                      n[i] = { ...p, end_date: e.target.value || null };
                      onProjectsChange(n);
                    }}
                  />
                </div>
                <OngoingCheckbox
                  label="I'm still working on this"
                  checked={Boolean(p.is_current)}
                  onChange={(on) => {
                    const n = [...projects];
                    n[i] = { ...p, is_current: on, end_date: on ? null : p.end_date };
                    onProjectsChange(n);
                  }}
                />
                {/* Project links (GitHub, Live Demo, etc.) */}
                <div className="mt-3">
                  <p className="mb-2 text-sm font-medium text-[var(--color-text-primary)]">Links</p>
                  <div className="space-y-2">
                    {(p.links ?? []).map((lnk: EntryLink, li: number) => (
                      <div key={li} className="flex items-end gap-2">
                        <Input
                          label={li === 0 ? 'Label' : undefined}
                          placeholder="e.g. GitHub, Live Demo…"
                          value={lnk.label}
                          onChange={(e) => {
                            const n = [...projects];
                            const nextLinks = [...(p.links ?? [])];
                            nextLinks[li] = { ...lnk, label: e.target.value };
                            n[i] = { ...p, links: nextLinks };
                            onProjectsChange(n);
                          }}
                          className="w-36 shrink-0"
                        />
                        <Input
                          label={li === 0 ? 'URL' : undefined}
                          placeholder="https://…"
                          value={lnk.url}
                          onChange={(e) => {
                            const n = [...projects];
                            const nextLinks = [...(p.links ?? [])];
                            nextLinks[li] = { ...lnk, url: e.target.value };
                            n[i] = { ...p, links: nextLinks };
                            onProjectsChange(n);
                          }}
                          className="min-w-0 flex-1"
                        />
                        <RemoveEntryButton
                          itemLabel="this project link"
                          className="mb-0.5 shrink-0"
                          onConfirm={() => {
                            const n = [...projects];
                            n[i] = { ...p, links: (p.links ?? []).filter((_, j) => j !== li) };
                            onProjectsChange(n);
                          }}
                        />
                      </div>
                    ))}
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-2"
                    onClick={() => {
                      const n = [...projects];
                      n[i] = { ...p, links: [...(p.links ?? []), { label: '', url: '' }] };
                      onProjectsChange(n);
                    }}
                  >
                    + Add link
                  </Button>
                </div>
                <RemoveEntryButton
                  itemLabel={`project ${i + 1}`}
                  className="mt-2"
                  onConfirm={() => onProjectsChange(projects.filter((_, j) => j !== i))}
                />
              </div>
            ))}
            <Button
              variant="secondary"
              onClick={() =>
                onProjectsChange([
                  ...projects,
                  {
                    id: generateId(),
                    name: '',
                    description: '',
                    tech_stack: [],
                    links: [],
                    start_date: null,
                    end_date: null,
                  },
                ])
              }
            >
              Add project
            </Button>
          </div>
        ) : null}

        {tab === 'languages' ? (
          <div className={CV_FORM_STACK}>
            {languages.map((lang, i) => (
              <div key={lang.id} className={FORM_CARD}>
                <div className={cn('grid sm:grid-cols-2', CV_FORM_GRID_GAP)}>
                  <Input
                    label="Language"
                    value={lang.language}
                    onChange={(e) => {
                      const n = [...languages];
                      n[i] = { ...lang, language: e.target.value };
                      onLanguagesChange(n);
                    }}
                  />
                  <Select
                    label="Proficiency"
                    value={lang.proficiency}
                    options={PROFICIENCY_OPTIONS}
                    onChange={(e) => {
                      const n = [...languages];
                      n[i] = {
                        ...lang,
                        proficiency: e.target.value as LanguageEntry['proficiency'],
                      };
                      onLanguagesChange(n);
                    }}
                  />
                </div>
                {selectedTemplateId === 'europass' && (
                  <div className="mt-3">
                    <p className="mb-2 text-xs font-medium text-[var(--color-muted)]">CEFR levels (optional)</p>
                    <div className="grid gap-2 sm:grid-cols-4">
                      {(['listening', 'reading', 'spoken', 'writing'] as const).map((skill) => (
                        <Select
                          key={skill}
                          label={skill.charAt(0).toUpperCase() + skill.slice(1)}
                          value={lang.cefr?.[skill] ?? ''}
                          options={[
                            { value: '', label: '—' },
                            ...['A1','A2','B1','B2','C1','C2','Native'].map((v) => ({ value: v, label: v })),
                          ]}
                          onChange={(e) => {
                            const n = [...languages];
                            n[i] = {
                              ...lang,
                              cefr: { ...lang.cefr, [skill]: e.target.value || undefined },
                            };
                            onLanguagesChange(n);
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}
                <RemoveEntryButton
                  itemLabel={`language entry ${i + 1}`}
                  className="mt-2"
                  onConfirm={() => onLanguagesChange(languages.filter((_, j) => j !== i))}
                />
              </div>
            ))}
            <Button
              variant="secondary"
              onClick={() =>
                onLanguagesChange([
                  ...languages,
                  { id: generateId(), language: '', proficiency: 'fluent' },
                ])
              }
            >
              Add language
            </Button>
          </div>
        ) : null}

        {tab === 'certifications' ? (
          <div className={CV_FORM_STACK}>
            {certifications.map((c, i) => (
              <div key={c.id} className={FORM_CARD}>
                <div className={cn('grid sm:grid-cols-2', CV_FORM_GRID_GAP)}>
                  <Input
                    className="sm:col-span-2"
                    label="Certification name"
                    value={c.name}
                    onChange={(e) => {
                      const n = [...certifications];
                      n[i] = { ...c, name: e.target.value };
                      onCertificationsChange(n);
                    }}
                  />
                  <Input
                    label="Issuer"
                    value={c.issuer ?? ''}
                    onChange={(e) => {
                      const n = [...certifications];
                      n[i] = { ...c, issuer: e.target.value };
                      onCertificationsChange(n);
                    }}
                  />
                  <Input
                    label="Issue date"
                    type="month"
                    value={c.issue_date?.slice(0, 7) ?? ''}
                    onChange={(e) => {
                      const n = [...certifications];
                      n[i] = { ...c, issue_date: e.target.value };
                      onCertificationsChange(n);
                    }}
                  />
                  <Input
                    label="Expiry (optional)"
                    type="month"
                    value={c.expiry_date?.slice(0, 7) ?? ''}
                    onChange={(e) => {
                      const n = [...certifications];
                      n[i] = { ...c, expiry_date: e.target.value || null };
                      onCertificationsChange(n);
                    }}
                  />
                  <div className="sm:col-span-2">
                    <p className="mb-2 text-sm font-medium text-[var(--color-text-primary)]">Credential links (optional)</p>
                    <div className="space-y-2">
                      {(c.links ?? []).map((lnk: EntryLink, li: number) => (
                        <div key={li} className="flex items-end gap-2">
                          <Input
                            label={li === 0 ? 'Label' : undefined}
                            placeholder="e.g. Credential, Badge…"
                            value={lnk.label}
                            onChange={(e) => {
                              const n = [...certifications];
                              const nextLinks = [...(c.links ?? [])];
                              nextLinks[li] = { ...lnk, label: e.target.value };
                              n[i] = { ...c, links: nextLinks };
                              onCertificationsChange(n);
                            }}
                            className="w-36 shrink-0"
                          />
                          <Input
                            label={li === 0 ? 'URL' : undefined}
                            placeholder="https://…"
                            value={lnk.url}
                            onChange={(e) => {
                              const n = [...certifications];
                              const nextLinks = [...(c.links ?? [])];
                              nextLinks[li] = { ...lnk, url: e.target.value };
                              n[i] = { ...c, links: nextLinks };
                              onCertificationsChange(n);
                            }}
                            className="min-w-0 flex-1"
                          />
                          <RemoveEntryButton
                            itemLabel="this credential link"
                            className="mb-0.5 shrink-0"
                            onConfirm={() => {
                              const n = [...certifications];
                              n[i] = { ...c, links: (c.links ?? []).filter((_, j) => j !== li) };
                              onCertificationsChange(n);
                            }}
                          />
                        </div>
                      ))}
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="mt-2"
                      onClick={() => {
                        const n = [...certifications];
                        n[i] = { ...c, links: [...(c.links ?? []), { label: '', url: '' }] };
                        onCertificationsChange(n);
                      }}
                    >
                      + Add link
                    </Button>
                  </div>
                </div>
                <RemoveEntryButton
                  itemLabel={`certification ${i + 1}`}
                  className="mt-2"
                  onConfirm={() => onCertificationsChange(certifications.filter((_, j) => j !== i))}
                />
              </div>
            ))}
            <Button
              variant="secondary"
              onClick={() =>
                onCertificationsChange([
                  ...certifications,
                  {
                    id: generateId(),
                    name: '',
                    issuer: '',
                    issue_date: '',
                    expiry_date: null,
                    links: [],
                  },
                ])
              }
            >
              Add certification
            </Button>
          </div>
        ) : null}

        {tab === 'references' ? (
          <div className={CV_FORM_STACK}>
            <p className="text-sm text-[var(--color-muted)]">
              Add up to two professional references (name, role, and contact optional).
            </p>
            {referrals.map((r, i) => (
              <div key={r.id} className={FORM_CARD}>
                <div className={cn('grid sm:grid-cols-2', CV_FORM_GRID_GAP)}>
                  <Input
                    className="sm:col-span-2"
                    label="Name"
                    value={r.name}
                    onChange={(e) => {
                      const n = [...referrals];
                      n[i] = { ...r, name: e.target.value };
                      onReferralsChange(n);
                    }}
                  />
                  <Input
                    label="Title / role"
                    value={r.title ?? ''}
                    onChange={(e) => {
                      const n = [...referrals];
                      n[i] = { ...r, title: e.target.value || null };
                      onReferralsChange(n);
                    }}
                  />
                  <Input
                    label="Company"
                    value={r.company ?? ''}
                    onChange={(e) => {
                      const n = [...referrals];
                      n[i] = { ...r, company: e.target.value || null };
                      onReferralsChange(n);
                    }}
                  />
                  <Input
                    label="Relationship"
                    value={r.relationship ?? ''}
                    placeholder="e.g. Former manager"
                    onChange={(e) => {
                      const n = [...referrals];
                      n[i] = { ...r, relationship: e.target.value || null };
                      onReferralsChange(n);
                    }}
                  />
                  <Input
                    label="Email"
                    type="email"
                    value={r.email ?? ''}
                    onChange={(e) => {
                      const n = [...referrals];
                      n[i] = { ...r, email: e.target.value || null };
                      onReferralsChange(n);
                    }}
                  />
                  <Input
                    label="Phone"
                    value={r.phone ?? ''}
                    onChange={(e) => {
                      const n = [...referrals];
                      n[i] = { ...r, phone: e.target.value || null };
                      onReferralsChange(n);
                    }}
                  />
                </div>
                <RemoveEntryButton
                  itemLabel={`reference ${i + 1}`}
                  className="mt-2"
                  onConfirm={() => onReferralsChange(referrals.filter((_, j) => j !== i))}
                />
              </div>
            ))}
            {referrals.length < 2 ? (
              <Button
                variant="secondary"
                onClick={() =>
                  onReferralsChange([
                    ...referrals,
                    {
                      id: generateId(),
                      name: '',
                      title: null,
                      company: null,
                      email: null,
                      phone: null,
                      relationship: null,
                    },
                  ])
                }
              >
                Add reference
              </Button>
            ) : null}
          </div>
        ) : null}

        {tab === 'publications' ? (
          <PublicationsSection publications={publications} onChange={onPublicationsChange} />
        ) : null}

        {tab === 'research' ? (
          <ResearchSection research={research} onChange={onResearchChange} />
        ) : null}

        {tab === 'volunteer' ? (
          <VolunteerSection volunteer={volunteer} onChange={onVolunteerChange} />
        ) : null}

        {tab === 'interests' ? (
          <InterestsSection interestsText={interestsText} onChange={onInterestsTextChange} />
        ) : null}

        {tab === 'custom' ? (
          <CustomSectionsForm custom={custom} onChange={onCustomChange} />
        ) : null}

        {tab === 'awards' ? (
          <div className={CV_FORM_STACK}>
            {awards.map((a, i) => (
              <div key={a.id} className={FORM_CARD}>
                <div className={cn('grid sm:grid-cols-2', CV_FORM_GRID_GAP)}>
                  <Input
                    className="sm:col-span-2"
                    label="Title"
                    value={a.title}
                    onChange={(e) => {
                      const n = [...awards];
                      n[i] = { ...a, title: e.target.value };
                      onAwardsChange(n);
                    }}
                  />
                  <Input
                    label="Issuer / organization"
                    value={a.issuer ?? ''}
                    onChange={(e) => {
                      const n = [...awards];
                      n[i] = { ...a, issuer: e.target.value };
                      onAwardsChange(n);
                    }}
                  />
                  <Input
                    label="Date (month)"
                    type="month"
                    value={a.date?.slice(0, 7) ?? ''}
                    onChange={(e) => {
                      const n = [...awards];
                      n[i] = { ...a, date: e.target.value };
                      onAwardsChange(n);
                    }}
                  />
                </div>
                <Textarea
                  className="mt-3"
                  label="Description (optional)"
                  value={a.description ?? ''}
                  onChange={(e) => {
                    const n = [...awards];
                    n[i] = { ...a, description: e.target.value || null };
                    onAwardsChange(n);
                  }}
                />
                <div className="mt-2 flex flex-wrap justify-end gap-2">
                  <CvAtsPolishButton onAuthRequired={onRequireAiAuth}
                    disabled={!(a.description ?? '').trim()}
                    onClick={() =>
                      setRewriteTarget({
                        section: 'Awards',
                        inputLabel: `${a.title || 'Award'} description`,
                        sourceText: a.description ?? '',
                        extraContext: mergeExtraContext(),
                        onApply: (value) => {
                          const n = [...awards];
                          n[i] = { ...a, description: value || null };
                          onAwardsChange(n);
                        },
                      })
                    }
                  />
                </div>
                <RemoveEntryButton
                  itemLabel={`award ${i + 1}`}
                  className="mt-2"
                  onConfirm={() => onAwardsChange(awards.filter((_, j) => j !== i))}
                />
              </div>
            ))}
            <Button
              variant="secondary"
              onClick={() =>
                onAwardsChange([
                  ...awards,
                  {
                    id: generateId(),
                    title: '',
                    issuer: '',
                    date: '',
                    description: null,
                  },
                ])
              }
            >
              Add award
            </Button>
          </div>
        ) : null}
      </div>
      {rewriteTarget ? (
        <CVRewriteWithAIModal
          isOpen={Boolean(rewriteTarget)}
          onClose={() => setRewriteTarget(null)}
          section={rewriteTarget.section}
          inputLabel={rewriteTarget.inputLabel}
          sourceText={rewriteTarget.sourceText}
          extraContext={rewriteTarget.extraContext}
          onSelectSuggestion={(value) => rewriteTarget.onApply(value)}
          onAuthRequired={onRequireAiAuth}
        />
      ) : null}
    </div>
  );
}
