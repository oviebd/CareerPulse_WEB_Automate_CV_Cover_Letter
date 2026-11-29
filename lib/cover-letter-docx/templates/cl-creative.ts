import {
  BorderStyle,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  WidthType,
} from 'docx';
import { bodyParagraphs, para, runText } from '../helpers';
import type { CoverLetterDocxTheme, CoverLetterDocxVars } from '../types';
import { bodyLines } from '../theme';

/**
 * A two-column 4%/96% table relies on Word's own column-width heuristics —
 * in practice Word often ignores the percentage split and gives the empty
 * accent cell far more than 4%, squeezing the real content into a narrow
 * column. Rebuilt as a single full-width header band instead (shaded cell,
 * one row) with everything else flowing as ordinary full-width paragraphs.
 */
export function buildClCreative(
  vars: CoverLetterDocxVars,
  theme: CoverLetterDocxTheme
): (Paragraph | Table)[] {
  const lines = bodyLines(vars.cover_letter_body);
  const out: (Paragraph | Table)[] = [];

  out.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 100, type: WidthType.PERCENTAGE },
              shading: { fill: theme.accent, type: ShadingType.CLEAR },
              margins: { left: 200, right: 200, top: 160, bottom: 160 },
              borders: {
                top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              },
              children: [
                new Paragraph({
                  children: [
                    runText(theme, vars.applicant_name || ' ', {
                      bold: true,
                      size: 44,
                      color: 'FFFFFF',
                    }),
                  ],
                }),
                ...(vars.role_at_company
                  ? [
                      new Paragraph({
                        spacing: { before: 60 },
                        children: [
                          runText(theme, vars.role_at_company, {
                            bold: true,
                            size: 20,
                            color: 'FFFFFF',
                          }),
                        ],
                      }),
                    ]
                  : []),
              ],
            }),
          ],
        }),
      ],
    })
  );

  if (vars.contact_and_date) {
    out.push(
      para(theme, vars.contact_and_date, {
        size: 19,
        color: theme.mutedColor,
        spacingBefore: 160,
        spacingAfter: 200,
      })
    );
  }
  if (vars.company_name) out.push(para(theme, vars.company_name, { bold: true }));
  if (vars.hiring_manager_name) {
    out.push(para(theme, vars.hiring_manager_name, { spacingAfter: 200 }));
  }

  out.push(para(theme, vars.salutation || 'Dear Hiring Manager,', { spacingAfter: 160 }));
  out.push(...bodyParagraphs(theme, lines));
  out.push(para(theme, vars.closing || 'Sincerely,', { spacingBefore: 240 }));
  if (vars.applicant_name) {
    out.push(para(theme, vars.applicant_name, { bold: true }));
  }
  return out;
}
