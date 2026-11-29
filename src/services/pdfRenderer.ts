import { existsSync, readFileSync } from 'fs';
import path from 'path';
import puppeteer, { type Browser, type LaunchOptions } from 'puppeteer';
import type { CVData } from '@/src/types/cv.types';
import { applyCvSectionVisibility } from '@/lib/cv-section-visibility';
import { TEMPLATE_CONFIGS } from '@/src/config/templateConfig';
import { normalizeTemplateId } from '@/src/utils/cvDefaults';
import type { TemplateId } from '@/src/types/cv.types';

let browser: Browser | null = null;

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

/**
 * Build printable HTML: inject CV JSON, template config, shared renderer, and CSS.
 */
export function renderUnifiedHtml(cvData: CVData): string {
  const data = applyCvSectionVisibility(cvData, cvData.sectionVisibility);
  const tid = normalizeTemplateId(data.meta.templateId) as TemplateId;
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

  const cfg = { ...TEMPLATE_CONFIGS[tid] };
  cfg.showSkillBars =
    Boolean(data.showSkillProficiency) &&
    (cfg.showSkillBars || cfg.showsSkillRatingInCv);
  const fontFam = (data.meta.fontFamily || 'Inter').trim() || 'Inter';
  const fontParam = encodeURIComponent(fontFam).replace(/%20/g, '+');
  const fontHref = `https://fonts.googleapis.com/css2?family=${fontParam}:wght@300;400;500;600;700&display=swap`;

  const pageSize = data.meta.pageSize === 'Letter' ? 'Letter' : 'A4';
  const pageRule = `@page { size: ${pageSize}; margin: 14mm 16mm; }`;
  const inlineCss = `<style>\n${pageRule}\n${baseCss}\n${styleCss}\n</style>`;
  html = html.replace('</head>', `${inlineCss}\n</head>`);

  html = html.replace(
    /<link\s+id="gf"\s+href="[^"]*"/,
    `<link id="gf" href="${fontHref}"`
  );

  const boot = `
<script>window.__CV_DATA__=${safeScriptJson(data)};</script>
<script>window.__TEMPLATE_CONFIG__=${safeScriptJson(cfg)};</script>
<script>\n${sectionsJs}\n</script>
`;
  html = html.replace('</body>', `${boot}\n</body>`);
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
  await page.setContent(html, { waitUntil: 'load', timeout: 60000 });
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
      ? `<div style="width:100%;font-size:8px;color:#94a3b8;text-align:center;font-family:Inter,system-ui,sans-serif;padding-top:2mm;">${escapeFooterHtml(footer)} — Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>`
      : '<span></span>',
    margin: footer
      ? { top: '14mm', bottom: '18mm', left: '16mm', right: '16mm' }
      : undefined,
  });
  await page.close();
  return Buffer.from(pdf);
}

/** Step-wise CSS squeeze applied by "fit to N pages" — font-size floors at 9pt. */
const FIT_SCALE_STEPS = [1, 0.97, 0.94, 0.91, 0.9] as const;

function applyFitScale(html: string, scale: number): string {
  if (scale >= 1) return html;
  const bodyPt = Math.max(9, Math.round(10 * scale * 10) / 10);
  const css = `<style>
    .cv-page { font-size: ${bodyPt}pt !important; }
    .cv-section { margin-bottom: ${(12 * scale).toFixed(1)}pt !important; }
    .cv-section-title { margin: ${(16 * scale).toFixed(1)}pt 0 ${(8 * scale).toFixed(1)}pt !important; }
    .cv-card, .exp-block, .edu-block, .proj-block { margin-bottom: ${(10 * scale).toFixed(1)}pt !important; }
    .cv-bullets { margin-top: ${(6 * scale).toFixed(1)}pt !important; }
  </style>`;
  return html.replace('</head>', `${css}</head>`);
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

export async function generateCVPdf(cvData: CVData): Promise<Buffer> {
  const pdfOpts = {
    pageSize: cvData.meta.pageSize ?? ('A4' as const),
    printBg: true,
    footerName: cvData.meta.showPageFooter
      ? cvData.personal.fullName || undefined
      : undefined,
  };
  const target = cvData.meta.fitPages;
  const baseHtml = renderUnifiedHtml(cvData);
  if (!target) {
    return generatePDFFromHtml(baseHtml, pdfOpts);
  }

  let lastPdf = await generatePDFFromHtml(baseHtml, pdfOpts);
  for (const scale of FIT_SCALE_STEPS) {
    const html = applyFitScale(baseHtml, scale);
    const pdf = await generatePDFFromHtml(html, pdfOpts);
    lastPdf = pdf;
    if ((await countPdfPages(pdf)) <= target) break;
  }
  return lastPdf;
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
  await page.setContent(html, { waitUntil: 'load', timeout: 60000 });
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
