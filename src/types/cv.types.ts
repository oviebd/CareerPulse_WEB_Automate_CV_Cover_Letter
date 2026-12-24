// src/types/cv.types.ts

export type TemplateId =
  | 'classic'
  | 'modern'
  | 'academic'
  | 'technical'
  | 'minimal'
  | 'creative'
  | 'entry-level'
  | 'healthcare'
  | 'amber-strike'
  | 'midnight-pro'
  | 'golden-hour'
  | 'ocean-slate'
  | 'violet-edge'
  | 'ats-plain'
  | 'high-school'
  | 'executive'
  | 'researcher'
  | 'europass'
  | 'heritage'
  | 'ledger'
  | 'dateline'
  | 'section-bar'
  | 'masthead'
  | 'duo'
  | 'ivory'
  | 'portrait'
  | 'headline'
  | 'label'
  | 'frame'
  | 'contour'
  | 'ribbon'
  | 'folio'
  | 'slant'
  | 'mosaic'
  | 'arch'
  | 'blueprint'
  | 'horizon'
  | 'duotone';

export type LayoutType = 'single-column' | 'two-column' | 'sidebar';

export interface CVMeta {
  templateId: TemplateId;
  colorScheme: string;
  fontFamily: string;
  layout: LayoutType;
  pageSize: 'A4' | 'Letter';
  showPhoto: boolean;
  sectionOrder: string[];
  /** Show "Name — Page X of Y" footer on page 2+ of the PDF. Default off. */
  showPageFooter?: boolean;
  /** Tighten spacing/font size until the CV fits the given page count. */
  fitPages?: 1 | 2 | null;
}

export interface PersonalInfo {
  fullName: string;
  title: string;
  email: string;
  phone: string;
  location: string;
  photo?: string;
  dateOfBirth?: string;
  nationality?: string;
  links: {
    linkedin?: string;
    github?: string;
    portfolio?: string;
    orcid?: string;
    googleScholar?: string;
    researchGate?: string;
    behance?: string;
    dribbble?: string;
    website?: string;
    /** Header “Additional links” list (source of truth when present). */
    other?: { id?: string; label: string; url: string }[];
  };
}

export interface WorkExperience {
  id: string;
  company: string;
  logo?: string;
  role: string;
  type: 'full-time' | 'part-time' | 'contract' | 'freelance' | 'internship';
  location: string;
  remote: boolean;
  startDate: string;
  endDate: string;
  current: boolean;
  bullets: string[];
  technologies?: string[];
  highlights?: string;
  /** Bullets are shown as 1, 2, 3. */
  numbered?: boolean;
}

export interface Education {
  id: string;
  institution: string;
  degree: string;
  field: string;
  startDate: string;
  endDate: string;
  current: boolean;
  gpa?: string;
  thesis?: string;
  advisor?: string;
  coursework?: string[];
  honors?: string[];
}

export type SkillRating = 1 | 2 | 3 | 4 | 5;

export const SKILL_RATING_LABEL: Record<SkillRating, string> = {
  1: 'Beginner',
  2: 'Basic',
  3: 'Intermediate',
  4: 'Advanced',
  5: 'Professional',
};

export const SKILL_RATING_PCT: Record<SkillRating, number> = {
  1: 20,
  2: 40,
  3: 60,
  4: 80,
  5: 100,
};

export interface SkillItem {
  id: string;
  name: string;
  rating: SkillRating;
}

export interface SkillCategory {
  id: string;
  category: string;
  items: SkillItem[];
  displayOrder: number;
}

export interface Project {
  id: string;
  name: string;
  role: string;
  description: string;
  bullets: string[];
  technologies: string[];
  links: { label: string; url: string }[];
  startDate?: string;
  endDate?: string;
  /** Still going: prints "Present" as the end date. */
  current?: boolean;
  featured: boolean;
  /** Bullets are shown as 1, 2, 3. */
  numbered?: boolean;
}

export interface Publication {
  id: string;
  title: string;
  authors: string[];
  journal: string;
  year: string;
  doi?: string;
  url?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  type: 'journal' | 'conference' | 'book-chapter' | 'preprint' | 'thesis';
  status: 'published' | 'in-press' | 'under-review';
}

export interface Research {
  id: string;
  title: string;
  institution: string;
  role: string;
  startDate: string;
  endDate: string;
  current?: boolean;
  description: string;
  funding?: string;
}

export interface Certification {
  id: string;
  name: string;
  issuer: string;
  date: string;
  credentialId?: string;
  url?: string;
  expiry?: string;
}

export interface Award {
  id: string;
  title: string;
  issuer: string;
  date: string;
  description?: string;
}

export interface Volunteer {
  id: string;
  organization: string;
  role: string;
  startDate: string;
  endDate: string;
  current?: boolean;
  description: string;
}

export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2' | 'Native';

export interface Language {
  name: string;
  /** The editor's five levels, plus 'conversational' and 'professional' from older data. */
  proficiency:
    | 'basic'
    | 'intermediate'
    | 'conversational'
    | 'advanced'
    | 'fluent'
    | 'professional'
    | 'native';
  cefr?: {
    listening?: CefrLevel;
    reading?: CefrLevel;
    spoken?: CefrLevel;
    writing?: CefrLevel;
  };
}

export interface Reference {
  name: string;
  role: string;
  company: string;
  email?: string;
  phone?: string;
  relationship: string;
}

export interface CustomSection {
  id: string;
  title: string;
  items: {
    heading: string;
    subheading?: string;
    date?: string;
    description?: string;
    bullets?: string[];
    /** Bullets are shown as 1, 2, 3. */
    numbered?: boolean;
  }[];
}

/** Part of a text with its own style, or a link. Positions count characters. */
export interface CVTextMark {
  from: number;
  to: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  href?: string;
  /** One of the fonts in src/templates/fonts.json. */
  font?: string;
  /** In points. */
  size?: number;
  /** "#rrggbb" */
  color?: string;
}

/**
 * Bold, colour, links and so on, kept beside the plain text so that forms,
 * ATS checks and AI never see markup. `field` comes from lib/cv-text-format.ts.
 */
export interface CVTextFormat {
  field: string;
  text: string;
  marks: CVTextMark[];
}

/** Changes people made to a template's own layout. Anything missing follows the template. */
export interface CVPageLayout {
  columns?: 'one' | 'left' | 'right';
  /** Width of the side column, in percent of the page. */
  sideWidth?: number;
  sideSections?: string[];
  sectionOrder?: string[];
  spacing?: 'compact' | 'normal' | 'roomy';
  contactAlign?: 'left' | 'center' | 'right';
  contactOrder?: string[];
  contactHidden?: string[];
}

export interface CVData {
  meta: CVMeta;
  pageLayout?: CVPageLayout;
  textFormats?: CVTextFormat[];
  /** The user's own wording for headings, small labels and links (see lib/cv-labels.ts). */
  labels?: Record<string, string>;
  personal: PersonalInfo;
  /** Full postal / mailing address (legacy `address` column). */
  postalAddress?: string;
  /** Mirrors DB `section_visibility` — which blocks appear in export/preview. */
  sectionVisibility?: Record<string, boolean | undefined>;
  summary: string;
  experience: WorkExperience[];
  education: Education[];
  skills: SkillCategory[];
  projects: Project[];
  publications: Publication[];
  research: Research[];
  certifications: Certification[];
  awards: Award[];
  volunteer: Volunteer[];
  languages: Language[];
  interests: string[];
  references: Reference[];
  custom: CustomSection[];
  /** When true, render 1–5 skill ratings in preview/PDF/DOCX (if template supports them). */
  showSkillProficiency?: boolean;
  /** Free-tier watermark for PDF/preview */
  watermark?: boolean;
}
