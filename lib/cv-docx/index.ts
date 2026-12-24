import {
  Document,
  Footer,
  Packer,
  Paragraph,
  AlignmentType,
  LevelFormat,
} from 'docx';
import { withCleanBullets } from '@/lib/cv-bullets';
import { withoutHiddenContacts } from '@/lib/cv-page-layout';
import { withStyledText } from '@/lib/cv-text-format';
import { normalizeTemplateId } from '@/src/utils/cvDefaults';
import type { CVData } from '@/src/types/cv.types';
import { buildGoogleDocsLayout } from './layouts/google-docs-compat';
import { buildEuropassLayout } from './layouts/europass';
import { buildPremiumLayout } from './layouts/premium';
import { buildSingleColumnLayout } from './layouts/single-column';
import { buildTwoColumnStandardLayout } from './layouts/two-column-standard';
import { NUMBERED_LIST, run } from './primitives';
import { resolveDocxTheme } from './theme';
import type { DocxBlock } from './types';
import { isPremiumTemplate } from './utils';

function watermarkFooter(theme: ReturnType<typeof resolveDocxTheme>): Footer {
  return new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          ...run(theme, 'Created with CareerPulse', {
            size: 16,
            color: '9CA3AF',
          }),
        ],
      }),
    ],
  });
}

/** The 1, 2, 3 list style. Left out when no entry uses it, so other files stay as they were. */
function numbering(cv: CVData) {
  const owners = [
    ...(cv.experience ?? []),
    ...(cv.projects ?? []),
    ...(cv.custom ?? []).flatMap((c) => c.items ?? []),
  ];
  if (!owners.some((o) => o.numbered)) return undefined;
  const level = {
    level: 0,
    format: LevelFormat.DECIMAL,
    text: '%1.',
    alignment: AlignmentType.LEFT,
    // Same indent as the bullets.
    style: { paragraph: { indent: { left: 720, hanging: 360 } } },
  };
  return { config: [{ reference: NUMBERED_LIST, levels: [level] }] };
}

async function buildDocumentBlocks(
  cvData: CVData,
  opts?: { singleColumn?: boolean }
): Promise<DocxBlock[]> {
  const tid = normalizeTemplateId(cvData.meta?.templateId);
  const themed: CVData = {
    ...withCleanBullets(withStyledText(withoutHiddenContacts(cvData))),
    meta: { ...cvData.meta, templateId: tid },
  };
  const theme = resolveDocxTheme(themed, opts);

  if (theme.googleDocsCompat) {
    return buildGoogleDocsLayout(themed, theme);
  }

  if (tid === 'europass') {
    return buildEuropassLayout(themed, theme);
  }
  if (isPremiumTemplate(tid)) {
    return buildPremiumLayout(themed, theme);
  }
  if (theme.layout === 'two-column') {
    return buildTwoColumnStandardLayout(themed, theme);
  }
  return buildSingleColumnLayout(themed, theme);
}

/**
 * Build a themed Word (.docx) CV mirroring PDF template layout families.
 * `singleColumn` flattens two-column/premium table layouts into an
 * ATS-friendly single-column document (see ExportMenu's "ATS-friendly
 * Word" option) — default is the real per-template layout (two-column
 * table for modern/creative/technical and the five premium templates).
 */
export async function generateCVDocx(
  cvData: CVData,
  opts?: { singleColumn?: boolean }
): Promise<Buffer> {
  const theme = resolveDocxTheme(cvData, opts);
  const watermark = Boolean(cvData.watermark);
  const children = await buildDocumentBlocks(cvData, opts);

  const doc = new Document({
    numbering: numbering(cvData),
    sections: [
      {
        properties: {
          page: {
            margin: { top: 720, right: 720, bottom: 720, left: 720 },
          },
        },
        footers: watermark ? { default: watermarkFooter(theme) } : undefined,
        children: children as never,
      },
    ],
  });
  return Packer.toBuffer(doc);
}
