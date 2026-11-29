import { Paragraph, type Table } from 'docx';
import { bodyParagraphs, para } from '../helpers';
import type { CoverLetterDocxTheme, CoverLetterDocxVars } from '../types';
import { bodyLines } from '../theme';

export function buildClMinimal(
  vars: CoverLetterDocxVars,
  theme: CoverLetterDocxTheme
): (Paragraph | Table)[] {
  const lines = bodyLines(vars.cover_letter_body);
  const out: Paragraph[] = [];
  if (vars.date) {
    out.push(
      para(theme, vars.date, { size: 18, color: theme.mutedColor, spacingAfter: 200 })
    );
  }
  if (vars.applicant_name) {
    out.push(para(theme, vars.applicant_name, { size: 26, spacingAfter: 60 }));
  }
  if (vars.contact_line) {
    out.push(
      para(theme, vars.contact_line, { size: 18, color: theme.mutedColor, spacingAfter: 200 })
    );
  }
  if (vars.company_name) {
    out.push(para(theme, vars.company_name, { size: 20, color: theme.mutedColor }));
  }
  if (vars.hiring_manager_name) {
    out.push(
      para(theme, vars.hiring_manager_name, {
        size: 20,
        color: theme.mutedColor,
        spacingAfter: 200,
      })
    );
  }
  out.push(para(theme, vars.salutation || 'Dear Hiring Manager,', { spacingAfter: 160 }));
  out.push(...bodyParagraphs(theme, lines, 160));
  out.push(
    new Paragraph({
      spacing: { before: 200 },
      children: [],
    })
  );
  out.push(para(theme, vars.closing || 'Sincerely,'));
  if (vars.applicant_name) {
    out.push(para(theme, vars.applicant_name));
  }
  return out;
}
