import { BorderStyle, Paragraph, Table } from 'docx';
import { bodyParagraphs, para, runText } from '../helpers';
import type { CoverLetterDocxTheme, CoverLetterDocxVars } from '../types';
import { bodyLines } from '../theme';

export function buildClFormal(
  vars: CoverLetterDocxVars,
  theme: CoverLetterDocxTheme
): (Paragraph | Table)[] {
  const lines = bodyLines(vars.cover_letter_body);
  const out: (Paragraph | Table)[] = [];

  // Letterhead: applicant name + contact, underlined with the accent — a
  // real header, not a decorative "Professional correspondence" banner.
  out.push(
    new Paragraph({
      spacing: { after: 60 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 12, color: theme.accent, space: 6 },
      },
      children: [
        runText(theme, vars.applicant_name || ' ', { bold: true, size: 32, color: theme.accent }),
      ],
    })
  );
  if (vars.contact_line) {
    out.push(
      para(theme, vars.contact_line, { size: 19, color: theme.mutedColor, spacingAfter: 200 })
    );
  }

  if (vars.date) out.push(para(theme, vars.date, { spacingAfter: 200 }));
  if (vars.company_name) out.push(para(theme, vars.company_name, { bold: true }));
  if (vars.hiring_manager_name) out.push(para(theme, vars.hiring_manager_name));
  if (vars.subject_line) out.push(para(theme, vars.subject_line, { spacingAfter: 200 }));

  out.push(para(theme, vars.salutation || 'Dear Hiring Manager,', { spacingAfter: 160 }));
  out.push(...bodyParagraphs(theme, lines));
  out.push(para(theme, vars.closing || 'Yours faithfully,', { spacingBefore: 240 }));
  if (vars.applicant_name) {
    out.push(para(theme, vars.applicant_name, { bold: true }));
  }
  return out;
}
