import { existsSync, readFileSync } from 'fs';
import path from 'path';
import puppeteer, { type Browser, type LaunchOptions } from 'puppeteer';
import type { CVData } from '@/src/types/cv.types';
import { withBulletSources, withCleanBullets } from '@/lib/cv-bullets';
import { withHints } from '@/lib/cv-new-entry';
import { pageLayoutCss, resolvePageLayout, withoutHiddenContacts } from '@/lib/cv-page-layout';
import { applyCvSectionVisibility } from '@/lib/cv-section-visibility';
import { fontsInText, withStyledText } from '@/lib/cv-text-format';
import { CV_TEXT_FONTS, TEMPLATE_CONFIGS } from '@/src/config/templateConfig';
import { normalizeTemplateId } from '@/src/utils/cvDefaults';
import type { TemplateId } from '@/src/types/cv.types';
import { TIGHTEN_STEPS, withPreviewPages } from '@/src/services/previewPages';
import {
  embedTemplateFonts,
  hasTemplateFont,
  linkTemplateFonts,
} from '@/src/services/templateFonts';

let browser: Browser | null = null;

/** Default in the editor's font picker; treated as "use the template's own font". */
const DEFAULT_FONT_FAMILY = 'Inter';

const PUPPETEER_ARGS = [
  '--no-sandbox',
  '--disable-setuid-sandbox',
  '--disable-dev-shm-usage',
  '--disable-gpu',
  '--font-render-hinting=none',
] as const;

function getPuppeteerLaunchOptions(): LaunchOptions {
  const envPath = process.env.PUPPETEER_EXECUTABLE_PATH;
  if (envPath && existsSync(envPath)) {
    return {
      headless: true,
      executablePath: envPath,
      args: [...PUPPETEER_ARGS],
    };
  }
  const bundled = puppeteer.executablePath();
  if (existsSync(bundled)) {
    return {
      headless: true,
      args: [...PUPPETEER_ARGS],
    };
  }
  return {
    headless: true,
    channel: 'chrome',
    args: [...PUPPETEER_ARGS],
  };
}

export async function getBrowser(): Promise<Browser> {
  if (!browser || !browser.isConnected()) {
    browser = await puppeteer.launch(getPuppeteerLaunchOptions());
  }
  return browser;
}

export async function closePdfBrowser(): Promise<void> {
  if (browser && browser.isConnected()) {
    await browser.close();
    browser = null;
  }
}

function safeScriptJson(obj: unknown): string {
  return JSON.stringify(obj)
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
    .replace(/</g, '\\u003c');
}

function templateDir(id: string): string {
  return path.join(process.cwd(), 'src', 'templates', id);
}

function readUtf8(p: string): string {
  return readFileSync(p, 'utf-8');
}

export interface RenderHtmlOptions {
  /** Marks the text that can be edited in the live preview. Never use it for a PDF. */
  editable?: boolean;
  /** Entry that was just added on the page; its blank fields say what to type. */
  draft?: string;
  /** One long page that fits a phone, for editing there. The PDF keeps its own layout. */
  phone?: boolean;
}

/** Everything below each other, in reading order, at the width of the phone. */
const PHONE_CSS = `
html, body { background: #fff; }
body { max-width: none; }
.cv-page .cv-two-col { display: flex; flex-direction: column; margin-top: 0; }
.cv-page.cv-page .cv-two-col > :is(.cv-main, .cv-sidebar),
.cv-page :is(.cv-flow, .cv-main, .cv-sidebar) { padding: 20px; margin-top: 0; }
.cv-page :is(.violet-banner, .eu-header) { padding: 24px 20px; }
.tpl-creative .cv-header { padding: 24px 20px; }
.cv-page :is(.ref-grid, .skill-list) { grid-template-columns: minmax(0, 1fr); }
.cv-page .eu-timeline-row { display: block; }
.cv-page .eu-info-table .eu-info-label { width: 30%; }
.cv-page .eu-cefr-table { table-layout: fixed; font-size: 7.5pt; }
.cv-page .eu-cefr-table :is(th, td) { padding: 3pt 2pt; }`;

/**
 * Build printable HTML: inject CV JSON, template config, shared renderer, and CSS.
 */
export function renderUnifiedHtml(cvData: CVData, options: RenderHtmlOptions = {}): string {
  const editable = Boolean(options.editable);
  let visible = withoutHiddenContacts(applyCvSectionVisibility(cvData, cvData.sectionVisibility));
  if (editable) visible = withHints(visible, options.draft);
  const styled = withStyledText(visible);
  const clean = withCleanBullets(styled);
  const tid = normalizeTemplateId(clean.meta.templateId) as TemplateId;
  const data = editable ? withBulletSources(clean, styled) : clean;
  const dir = templateDir(tid);
  const indexPath = path.join(dir, 'index.html');
  const stylePath = path.join(dir, 'style.css');
  const sharedBase = path.join(
    process.cwd(),
    'src',
    'templates',
    'shared',
    'base.css'
  );
  const sharedJs = path.join(
    process.cwd(),
    'src',
    'templates',
    'shared',
    'sections.js'
  );

  let html = readUtf8(indexPath);
  const styleCss = existsSync(stylePath) ? readUtf8(stylePath) : '';
  const baseCss = existsSync(sharedBase) ? readUtf8(sharedBase) : '';
  const sectionsJs = readUtf8(sharedJs);

  const cfg = {
    ...TEMPLATE_CONFIGS[tid],
    page: visible.pageLayout ? resolvePageLayout(visible, tid) : undefined,
  };
  cfg.showSkillBars =
    Boolean(data.showSkillProficiency) &&
    (cfg.showSkillBars || cfg.showsSkillRatingInCv);
  // Inter is the editor default, i.e. "no choice made": leave --cv-font unset so
  // each template keeps its own typeface (e.g. Academic's serif).
  const picked = (data.meta.fontFamily || '').trim();
  const userFont =
    picked !== DEFAULT_FONT_FAMILY && hasTemplateFont(picked) ? picked : null;
  // While editing, any font can be picked without loading the page again.
  const textFonts = editable ? CV_TEXT_FONTS : fontsInText(visible);
  html = linkTemplateFonts(html, [...(userFont ? [userFont] : []), ...textFonts]);

  const pageSize = data.meta.pageSize === 'Letter' ? 'Letter' : 'A4';
  // Zero margin: the templates supply it as padding — see "Page model" in base.css.
  const pageRule = `@page { size: ${pageSize}; margin: 0; }`;
  const fontRule = userFont
    ? `:root { --cv-font: '${userFont}', system-ui, sans-serif; }`
    : '';
  const inlineCss = `<style>\n${pageRule}\n${fontRule}\n${baseCss}\n${styleCss}\n${pageLayoutCss(visible, tid)}${options.phone ? PHONE_CSS : ''}\n</style>`;
  html = html.replace('</head>', () => `${inlineCss}\n</head>`);

  const boot = `
<script>window.__CV_DATA__=${safeScriptJson(data)};</script>
<script>window.__TEMPLATE_CONFIG__=${safeScriptJson(cfg)};</script>${
    editable
      ? `\n<script>window.__CV_EDIT__=true;window.__CV_DRAFT__=${safeScriptJson(options.draft ?? '')};</script>`
      : ''
  }
<script>\n${sectionsJs}\n</script>
`;
  html = html.replace('</body>', () => `${boot}\n</body>`);
  return html;
}

function escapeFooterHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export async function generatePDFFromHtml(
  html: string,
  opts?: {
    pageSize?: 'A4' | 'Letter';
    printBg?: boolean;
    footerName?: string;
  }
): Promise<Buffer> {
  const b = await getBrowser();
  const page = await b.newPage();
  const pageSize = opts?.pageSize ?? 'A4';
  await page.setContent(embedTemplateFonts(html), { waitUntil: 'load', timeout: 60000 });
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await page.setViewport({
    width: 1200,
    height: 1600,
    deviceScaleFactor: 1.5,
  });
  const footer = opts?.footerName;
  const pdf = await page.pdf({
    format: pageSize,
    printBackground: opts?.printBg ?? true,
    preferCSSPageSize: true,
    scale: 1,
    displayHeaderFooter: Boolean(footer),
    headerTemplate: '<span></span>',
    footerTemplate: footer
      ? `<div style="width:100%;-webkit-print-color-adjust:exact;font-size:8px;color:#94a3b8;text-align:center;font-family:Inter,system-ui,sans-serif;padding-top:2mm;">${escapeFooterHtml(footer)} — Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>`
      : '<span></span>',
    margin: footer
      ? { top: '14mm', bottom: '18mm', left: '16mm', right: '16mm' }
      : undefined,
  });
  await page.close();
  return Buffer.from(pdf);
}

async function countPdfPages(buf: Buffer): Promise<number> {
  try {
    const { ensurePdfjsServerReady } = await import('@/lib/pdfjs-server');
    const pdfjs = await ensurePdfjsServerReady();
    const doc = await pdfjs.getDocument({
      data: new Uint8Array(buf),
      useSystemFonts: true,
      isEvalSupported: false,
      useWorkerFetch: false,
      disableFontFace: true,
    }).promise;
    const n = doc.numPages;
    await doc.destroy();
    return n;
  } catch {
    return 1;
  }
}

function pageFooterName(cvData: CVData): string | undefined {
  return cvData.meta.showPageFooter
    ? cvData.personal.fullName || undefined
    : undefined;
}

/** On-screen preview split into the same pages as `generateCVPdf`. */
export function renderPagedPreviewHtml(cvData: CVData, options: RenderHtmlOptions = {}): string {
  return withPreviewPages(renderUnifiedHtml(cvData, options), {
    pageSize: cvData.meta.pageSize,
    footerName: pageFooterName(cvData),
    fitPages: cvData.meta.fitPages,
    avoidShortLastPage: true,
  });
}

/** Lets the preview choose how much to shorten the CV, so that the PDF always matches it. */
async function chooseTightenCss(cvData: CVData): Promise<string> {
  const page = await (await getBrowser()).newPage();
  try {
    await page.setContent(embedTemplateFonts(renderPagedPreviewHtml(cvData)), {
      waitUntil: 'load',
      timeout: 60000,
    });
    await page.waitForFunction(() => document.documentElement.dataset.pageCount, {
      timeout: 15000,
    });
    const step = await page.evaluate(() => Number(document.documentElement.dataset.tightenStep));
    return step ? TIGHTEN_STEPS[step - 1] : '';
  } finally {
    await page.close();
  }
}

export async function generateCVPdf(cvData: CVData): Promise<Buffer> {
  const css = await chooseTightenCss(cvData);
  const html = renderUnifiedHtml(cvData).replace('</head>', () => `<style>${css}</style></head>`);
  return generatePDFFromHtml(html, {
    pageSize: cvData.meta.pageSize ?? 'A4',
    printBg: true,
    footerName: pageFooterName(cvData),
  });
}

/** Page count for the "fit to N pages" editor warning badge. */
export async function getCVPageCount(cvData: CVData): Promise<number> {
  const pdf = await generateCVPdf({ ...cvData, meta: { ...cvData.meta, fitPages: null } });
  return countPdfPages(pdf);
}

export async function generateCVPreview(cvData: CVData): Promise<string> {
  const html = renderUnifiedHtml(cvData);
  const b = await getBrowser();
  const page = await b.newPage();
  await page.setContent(embedTemplateFonts(html), { waitUntil: 'load', timeout: 60000 });
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await page.setViewport({
    width: 794,
    height: 1123,
    deviceScaleFactor: 1.5,
  });
  const buf = await page.screenshot({ type: 'png', fullPage: true });
  await page.close();
  return Buffer.from(buf).toString('base64');
}
