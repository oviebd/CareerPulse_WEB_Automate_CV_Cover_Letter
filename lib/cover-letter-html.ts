import { injectTemplateData } from '@/lib/pdf';
import { resolveEffectiveTier } from '@/lib/dev-subscription';
import { withPreviewPages } from '@/src/services/previewPages';
import { linkTemplateFonts } from '@/src/services/templateFonts';
import type { CoverLetterDocxVars } from '@/lib/cover-letter-docx/types';

/** Escape a value injected into the raw `{{key}}` HTML templates via string replacement. */
export function escapeHtml(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatLetterDate(
  date: string | Date,
  locale: string | undefined
): string {
  return new Date(date).toLocaleDateString(locale || 'en-GB', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function buildCoverLetterVariables(
  cv: {
    full_name?: string | null;
    email?: string | null;
    phone?: string | null;
    location?: string | null;
    linkedin_url?: string | null;
  } | null,
  letter: {
    content: string;
    company_name: string | null;
    job_title: string | null;
    applicant_name?: string | null;
    applicant_role?: string | null;
    applicant_email?: string | null;
    applicant_phone?: string | null;
    applicant_location?: string | null;
    hiring_manager_name?: string | null;
  },
  accent: string,
  options?: { locale?: string; date?: string | Date; templateId?: string }
): CoverLetterDocxVars {
  const applicantName = letter.applicant_name ?? cv?.full_name ?? '';
  const hiringManager = (letter.hiring_manager_name ?? '').trim();
  const salutation = hiringManager
    ? `Dear ${hiringManager},`
    : 'Dear Hiring Manager,';
  const email = letter.applicant_email ?? cv?.email ?? '';
  const phone = letter.applicant_phone ?? cv?.phone ?? '';
  const location = letter.applicant_location ?? cv?.location ?? '';
  const companyName = letter.company_name ?? '';
  const jobTitle = letter.job_title ?? letter.applicant_role ?? '';
  const date = formatLetterDate(options?.date ?? new Date(), options?.locale);
  const contactLine = [email, phone, location].filter(Boolean).join(' · ');

  return {
    applicant_name: applicantName,
    applicant_email: email,
    applicant_phone: phone,
    applicant_location: location,
    applicant_linkedin: cv?.linkedin_url ?? '',
    company_name: companyName,
    job_title: jobTitle,
    hiring_manager_name: hiringManager,
    salutation,
    // Formal convention: "faithfully" only when the recipient isn't named.
    closing:
      options?.templateId !== 'cl-formal'
        ? 'Sincerely,'
        : hiringManager
          ? 'Yours sincerely,'
          : 'Yours faithfully,',
    date,
    contact_line: contactLine,
    contact_and_date: [contactLine, date].filter(Boolean).join(' · '),
    subject_line: jobTitle ? `Re: ${jobTitle}` : '',
    role_at_company:
      jobTitle && companyName
        ? `${jobTitle} at ${companyName}`
        : jobTitle || companyName,
    // Kept as plain text (real \n, no HTML escaping) — this is the shared
    // value DOCX text runs consume directly. The HTML path escapes it (and
    // every other field) separately in renderCoverLetterPageHtml, right
    // before injectTemplateData's unescaped {{key}} substitution.
    cover_letter_body: letter.content,
    primary_color: accent,
  };
}

export function applyCoverLetterWatermark(
  html: string,
  subscriptionTier: string | null | undefined
): string {
  const tier = resolveEffectiveTier(subscriptionTier);
  if (tier !== 'free') return html;
  return html.replace(
    '</body>',
    '<div style="position:fixed;bottom:7mm;right:10mm;font-size:9px;color:#64748b;">Created with CareerPulse</div></body>'
  );
}

/**
 * Injects a small <style> block into the rendered HTML so that when the page
 * is displayed inside a scaled preview iframe the body does NOT stretch to a
 * full A4 page and no scrollbar appears (which would clip the right edge).
 * This MUST NOT be applied to the PDF/print pipeline — only call it for
 * screen-preview responses.
 */
export function injectPreviewStyles(html: string): string {
  const previewCss = [
    'html{margin:0!important;padding:0!important;overflow:hidden!important;',
    'color-scheme:light!important;background:#fff!important;}',
    'html,body{min-height:0!important;height:auto!important;}',
    'body{box-sizing:border-box!important;width:794px!important;',
    'overflow:visible!important;margin:0 auto!important;',
    'background:#fff!important;color:#0f172a!important;}',
  ].join('');
  return html.replace('</head>', `<style>${previewCss}</style></head>`);
}

/** Blank lines separate paragraphs. Real <p> elements let the browser keep each one
 * whole at a page break, which runs of <br/> prevent. */
function letterBodyToHtml(escaped: string): string {
  return escaped
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${p.replaceAll('\n', '<br/>')}</p>`)
    .join('');
}

/** Escape every variable for the `{{key}}` HTML templates; `cover_letter_body`
 * is split into paragraphs after escaping, so a `<script>` or `<b>` typed into
 * the letter body renders as literal text. */
function escapeVarsForHtml(vars: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(vars)) {
    const escaped = escapeHtml(value ?? '');
    out[key] = key === 'cover_letter_body' ? letterBodyToHtml(escaped) : escaped;
  }
  return out;
}

export function renderCoverLetterPageHtml(
  templateHtml: string,
  vars: Record<string, string>,
  subscriptionTier: string | null | undefined,
  /** `thumbnail`: one continuous sheet for cards. `pages`: split like the PDF. */
  { preview }: { preview?: 'thumbnail' | 'pages' } = {}
): string {
  let html = injectTemplateData(linkTemplateFonts(templateHtml), escapeVarsForHtml(vars));
  html = applyCoverLetterWatermark(html, subscriptionTier);
  if (preview === 'thumbnail') html = injectPreviewStyles(html);
  if (preview === 'pages') html = withPreviewPages(html);
  return html;
}

export function sampleCoverLetterPlainText(): string {
  return [
    'I am writing to express my interest in the role. With several years of experience in similar positions, I am confident I can contribute from day one.',
    'In my current role, I have led cross-functional initiatives, improved key metrics, and collaborated closely with stakeholders. I would welcome the opportunity to bring that same focus to your team.',
    'Thank you for considering my application. I look forward to discussing how my background aligns with your needs.',
  ].join('\n\n');
}

export function getSampleCoverLetterPreviewVars(
  accent: string,
  templateId?: string
): Record<string, string> {
  return buildCoverLetterVariables(
    {
      full_name: 'Alex Rahman',
      email: 'alex.rahman@email.com',
      phone: '+1 555 010 2030',
      location: 'Dhaka, Bangladesh',
      linkedin_url: 'linkedin.com/in/alexrahman',
    },
    {
      content: sampleCoverLetterPlainText(),
      company_name: 'Acme Corp',
      job_title: 'Senior Product Manager',
    },
    accent,
    { templateId }
  );
}
