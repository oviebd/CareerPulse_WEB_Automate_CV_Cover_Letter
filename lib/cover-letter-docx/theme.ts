import type { CoverLetterDocxTheme, CoverLetterDocxVars } from './types';

export function resolveCoverLetterTheme(
  vars: CoverLetterDocxVars
): CoverLetterDocxTheme {
  const accent = (vars.primary_color ?? '#2563EB').replace(/^#/, '').toUpperCase();
  return {
    accent: /^[0-9A-F]{6}$/.test(accent) ? accent : '2563EB',
    bodyFont: 'Calibri',
    headingFont: 'Calibri',
    bodyColor: '0F172A',
    mutedColor: '64748B',
  };
}

/** `cover_letter_body` is plain text (real `\n`, not HTML-escaped) — the
 * HTML path escapes and <br/>-ifies its own copy separately. DOCX text runs
 * render it as-is, so this just splits into non-empty paragraph lines. */
export function bodyLines(body: string): string[] {
  return body
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
}
