import { readFileSync } from 'fs';
import path from 'path';

/** Zooms the content (type and spacing together); full-bleed page panels are unaffected. */
const zoom = (scale: number) => `#cv-root { zoom: ${scale}; }`;

/** Closer lines, entries and page margins, before the text gets really small. */
const COMPACT = `
:root { --page-x: 13mm; --page-y: 10mm; }
.cv-page { line-height: 1.32; }
.cv-section { margin-bottom: 8pt; }
.cv-section > h2 { margin-bottom: 4pt; }
.cv-header + .cv-section { margin-top: 8pt; }
.cv-card { margin-bottom: 5pt; }
.cv-bullets { margin-top: 2pt; }
.cv-bullets li { margin-bottom: 1pt; }
.skill-group { margin-bottom: 4pt; }
.cv-contact { margin-top: 3pt; }
.eu-header { padding-top: 7mm; padding-bottom: 6mm; }
.eu-photo { width: 20mm; height: 25mm; }
.tpl-high-school .cv-card { padding: 3pt 8pt; margin-bottom: 4pt; }`;

/**
 * CSS for each step that makes a CV shorter, mildest first. Body text is 10pt,
 * so a zoom of 0.9 makes it 9pt; bullets (9.5pt) become 8.6pt.
 */
export const TIGHTEN_STEPS: readonly string[] = [
  zoom(0.97),
  zoom(0.94),
  zoom(0.97) + COMPACT,
  zoom(0.94) + COMPACT,
  zoom(0.9) + COMPACT,
];

/** How many of the steps may be used to save a last page with only a few lines on it. */
const RESCUE_STEPS = 2;

export interface PreviewPagesOptions {
  pageSize?: 'A4' | 'Letter';
  /** Name in the "… — Page X of Y" footer; omit for no footer. */
  footerName?: string;
  fitPages?: number | null;
  /** Shorten a CV slightly when that saves a nearly empty last page. */
  avoidShortLastPage?: boolean;
}

/**
 * Makes preview HTML show real pages, broken where the PDF breaks.
 * Only for on-screen previews: the PDF must be printed from the plain HTML.
 */
export function withPreviewPages(html: string, options: PreviewPagesOptions = {}): string {
  const script = readFileSync(
    path.join(process.cwd(), 'src', 'templates', 'shared', 'paginate.js'),
    'utf-8'
  );
  const settings = JSON.stringify({
    pageSize: options.pageSize ?? 'A4',
    footerName: options.footerName,
    fitPages: options.fitPages ?? null,
    tightenSteps: TIGHTEN_STEPS,
    rescueSteps: options.avoidShortLastPage ? RESCUE_STEPS : 0,
  }).replace(/</g, '\\u003c');
  return html.replace(
    '</body>',
    // Hidden until split, so the unpaged layout never flashes.
    () =>
      `<style>body { visibility: hidden; }</style>\n<script>window.__PAGES__=${settings};</script>\n<script>\n${script}\n</script>\n</body>`
  );
}
