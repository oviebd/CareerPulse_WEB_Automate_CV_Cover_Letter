/**
 * Print regression harness: renders every CV template and every cover letter
 * template to PDF + PNG (the editor's paged preview) under tmp/gallery/, for a
 * handful of datasets. Also renders the DOCX output of each to PDF/PNG via
 * LibreOffice (`soffice`) when it's available on PATH.
 *
 * Every PDF is then read back and checked: nothing the user typed is missing,
 * the name is stored first (where CV scanners look), emails stay on one line,
 * no text overlaps or leaves the page margins (on any page), no blank pages,
 * no placeholder leftovers, nothing loaded from the network, and the editor
 * preview splits into the same pages. Exits non-zero if a check fails.
 *
 * Run: npm run render-gallery [-- <filter>]   e.g. `-- creative` or `-- __long`
 */
import { mkdir, writeFile, readFile } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import {
  closePdfBrowser,
  generateCVPdf,
  generatePDFFromHtml,
  getBrowser,
  renderPagedPreviewHtml,
  renderUnifiedHtml,
} from '../src/services/pdfRenderer';
import { withPreviewPages } from '../src/services/previewPages';
import { embedTemplateFonts } from '../src/services/templateFonts';
import { generateCVDocx } from '../lib/cv-docx';
import { withCleanBullets } from '../lib/cv-bullets';
import { getSampleCVData } from '../lib/cv-sample-data';
import {
  ALL_TEMPLATE_IDS,
  CL_TEMPLATE_IDS,
  TEMPLATE_CONFIGS,
} from '../src/config/templateConfig';
import { ensurePdfjsServerReady } from '../lib/pdfjs-server';
import type { CVData } from '../src/types/cv.types';
import { generateCoverLetterDocx } from '../lib/cover-letter-docx';
import {
  buildCoverLetterVariables,
  renderCoverLetterPageHtml,
} from '../lib/cover-letter-html';

const execFileAsync = promisify(execFile);

const OUT_DIR = path.join(process.cwd(), 'tmp', 'gallery');

// ---------------------------------------------------------------------------
// CV datasets
// ---------------------------------------------------------------------------

function cloneCv(data: CVData): CVData {
  return JSON.parse(JSON.stringify(data));
}

function longCvData(): CVData {
  const d = cloneCv(getSampleCVData('#2563EB'));
  d.personal.fullName = 'Maximilian Alexander Rahman-Chowdhury';
  d.personal.title =
    'Principal Staff Software Engineer & Distinguished Technical Architecture Lead';
  const base = d.experience[0];
  d.experience = Array.from({ length: 6 }, (_, i) => ({
    ...JSON.parse(JSON.stringify(base)),
    id: `exp-${i}`,
    company: `Northwind Labs ${i + 1}`,
    role: `Senior Engineer, Team ${i + 1}`,
    startDate: `20${18 + i}-01`,
    endDate: i === 5 ? '' : `20${19 + i}-01`,
    current: i === 5,
    bullets: [
      `Led a cross-functional initiative #${i + 1} that improved key delivery metrics.`,
      'Partnered with design and product to ship a major release on time.',
      'Mentored two engineers and ran the on-call rotation for the team.',
    ],
  }));
  return d;
}

function sparseCvData(): CVData {
  const d = cloneCv(getSampleCVData('#2563EB'));
  d.personal.phone = '';
  d.personal.location = '';
  d.personal.title = '';
  d.summary = 'Worked across R&D at AT&T. <b>test</b> of raw markup handling.';
  d.experience = d.experience.slice(0, 1);
  d.experience[0].bullets = ['Built internal tools for the R&D group at AT&T.'];
  d.projects = [];
  d.certifications = [];
  d.publications = [];
  d.research = [];
  d.awards = [];
  d.volunteer = [];
  d.references = [];
  return d;
}

/** Awkward but realistic input: photo, long unbroken strings, gaps, markup, many skills. */
function stressCvData(): CVData {
  const d = longCvData();
  d.personal.photo =
    'data:image/svg+xml,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"><rect width="300" height="400" fill="#94a3b8"/><circle cx="150" cy="150" r="70" fill="#f1f5f9"/><ellipse cx="150" cy="360" rx="120" ry="110" fill="#f1f5f9"/></svg>'
    );
  d.meta.showPhoto = true;
  d.personal.email = 'maximilian.alexander.rahman-chowdhury@engineering.northwind-labs.example.com';
  d.personal.links.linkedin = 'linkedin.com/in/maximilian-alexander-rahman-chowdhury-1234567890';
  d.summary += '\nSecond paragraph, for $100 & <b>markup</b>.';
  d.skills = [
    ['Programming Languages', ['TypeScript', 'Python', 'Go', 'C++', 'Kotlin']],
    ['Tools & Platforms', ['Docker', 'Kubernetes', 'PostgreSQL', 'Google Cloud Platform', 'Amazon Web Services (AWS)']],
    ['soft-skills', ['Leadership', 'Facilitation', 'Cross-functional communication']],
  ].map(([category, names], i) => ({
    id: `cat-${i}`,
    category: category as string,
    displayOrder: i,
    items: (names as string[]).map((name, j) => ({
      id: `cat-${i}-${j}`,
      name,
      rating: ((j % 5) + 1) as 1 | 2 | 3 | 4 | 5,
    })),
  }));
  d.projects = [0, 1].map((i) => ({
    ...cloneCv(d).projects[0],
    id: `proj-${i}`,
    name: `Distributed ledger ${i + 1}`,
    role: 'Maintainer',
    bullets: ['Cut settlement time from hours to minutes.', ''],
    links: [{ label: '', url: 'https://github.com/example/distributed-ledger' }],
  }));
  d.education[1].startDate = '';
  d.education[1].endDate = '';
  d.certifications.push({ id: 'c2', name: 'Certificate without issuer or date', issuer: '', date: '' });
  d.awards.push({ id: 'a2', title: 'Award with only a title', issuer: '', date: '' });
  d.experience[1].bullets.push('', '   ', '• Pasted with its own sign', '• First line\n• Second line');
  // Long enough to be split over two pages.
  d.experience[2].bullets = Array.from(
    { length: 8 },
    (_, i) => `Long job, point ${i + 1}: ran a programme across four countries and reported on its budget, risks and results to the board every quarter.`
  );
  d.projects[0].current = true;
  d.publications = (['published', 'in-press', 'under-review'] as const).map((status, i) => ({
    ...cloneCv(getSampleCVData('#2563EB')).publications[0],
    id: `pub-${i}`,
    status,
  }));
  d.references = ['martin.sole', 'maria-elena.fernandez', 'jo'].map((user, i) => ({
    name: `Referee ${i + 1}`,
    role: 'Head of Engineering',
    company: 'Northwind Labs',
    email: `${user}@engineering-example.org`,
    phone: '+1 555 010 2030',
    relationship: 'Former manager',
  }));
  return d;
}

const CV_DATASETS: { name: string; build: () => CVData }[] = [
  { name: 'sample', build: () => getSampleCVData('#2563EB') },
  { name: 'long', build: longCvData },
  { name: 'sparse', build: sparseCvData },
  { name: 'stress', build: stressCvData },
];

// ---------------------------------------------------------------------------
// Cover letter datasets
// ---------------------------------------------------------------------------

function clVars(kind: 'sample' | 'sparse' | 'long', templateId: string) {
  if (kind !== 'sparse') {
    return buildCoverLetterVariables(
      {
        full_name: 'Alex Rahman',
        email: 'alex.rahman@email.com',
        phone: '+1 555 010 2030',
        location: 'Dhaka, Bangladesh',
        linkedin_url: 'linkedin.com/in/alexrahman',
      },
      {
        content: [
          'I am writing to express my interest in the role. With several years of experience in similar positions, I am confident I can contribute from day one.',
          'In my current role, I have led cross-functional initiatives, improved key metrics, and collaborated closely with stakeholders.',
          ...(kind === 'long'
            ? Array.from(
                { length: 9 },
                (_, i) =>
                  `Paragraph ${i + 1}: over the past years I have worked with product, design and data teams to ship features that customers use every day, and I have learned to balance speed with care. I would bring that same approach, and the habits that support it, to your team.`
              )
            : []),
          'Thank you for considering my application.',
        ].join('\n\n'),
        company_name: 'Acme Corp',
        job_title: 'Senior Product Manager',
        hiring_manager_name: 'Jordan Blake',
      },
      '#2563EB',
      { templateId }
    );
  }
  return buildCoverLetterVariables(
    null,
    {
      content: 'Worked across R&D at AT&T. <b>test</b> of raw markup handling.',
      company_name: '',
      job_title: '',
    },
    '#2563EB',
    { templateId }
  );
}

const CL_DATASETS = ['sample', 'sparse', 'long'] as const;

// ---------------------------------------------------------------------------
// PDF checks
// ---------------------------------------------------------------------------

const PT_PER_MM = 72 / 25.4;
/** Smallest acceptable distance from text to the paper edge. */
const MIN_MARGIN_MM = 7;

/** Whitespace, case and hyphenation differ between input and laid-out text. */
const squash = (s: string) => s.normalize('NFKC').replace(/[\s\u00ad]+/g, '').toLowerCase();

/** Fields that are identifiers, enums or formatted before printing. */
const NOT_PRINTED_VERBATIM = new Set([
  'id', 'type', 'status', 'proficiency', 'category', 'photo', 'url', 'links', 'cefr',
  'startDate', 'endDate', 'date', 'expiry', 'dateOfBirth', 'nationality',
]);

/** Every string the user typed that must appear in the printed CV. */
function expectedCvText(d: CVData): string[] {
  const out: string[] = [];
  const walk = (v: unknown, key = '') => {
    if (NOT_PRINTED_VERBATIM.has(key)) return;
    if (typeof v === 'string') out.push(...v.split('\n'));
    else if (Array.isArray(v)) v.forEach((x) => walk(x));
    else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => walk(x, k));
  };
  const { meta, sectionVisibility: _visibility, ...content } = withCleanBullets(d);
  // Templates with basic education detail leave these out by design.
  const academic = TEMPLATE_CONFIGS[meta.templateId].educationDetail === 'academic';
  walk({
    ...content,
    education: content.education.map(({ thesis, advisor, coursework, honors, ...rest }) =>
      academic ? { ...rest, thesis, advisor, coursework, honors } : rest
    ),
  });
  for (const p of content.publications) {
    if (p.status !== 'published') out.push(p.status.replace('-', ' '));
  }
  return out.filter((s) => s.trim());
}

interface TextBox {
  str: string;
  l: number;
  r: number;
  b: number;
  t: number;
}

/** pdf.js may split a line into words; rejoin the ones that touch, starting from `box`. */
function lineText(box: TextBox, boxes: TextBox[]): string {
  let out = box.str;
  let right = box.r;
  const rest = boxes
    .filter((b) => Math.abs(b.b - box.b) < 0.5 && b.l > box.l)
    .sort((a, b) => a.l - b.l);
  for (const b of rest) {
    if (b.l - right > 8) break;
    out += ` ${b.str}`;
    right = b.r;
  }
  return out;
}

/** Sorted letters: comparable even though the PDF and the DOM order text differently. */
const letters = (s: string) =>
  Array.from(s.normalize('NFKC').toLowerCase().replace(/[^\p{L}]/gu, '')).sort().join('');

async function checkPdf(
  pdf: Buffer,
  expected: string[],
  headings: string[],
  previewPages: string[],
  cv?: CVData
): Promise<string[]> {
  const pdfjs = await ensurePdfjsServerReady();
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(pdf),
    useSystemFonts: true,
    isEvalSupported: false,
    useWorkerFetch: false,
    disableFontFace: true,
  }).promise;
  const problems: string[] = [];
  const lines: string[] = [];
  let all = '';
  if (previewPages.length !== doc.numPages) {
    problems.push(`preview shows ${previewPages.length} pages, PDF has ${doc.numPages}`);
  }
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const [, , width, height] = page.view;
    const { items } = await page.getTextContent();
    const boxes = items.flatMap((it): TextBox[] => {
      if (!('str' in it) || !it.str.trim()) return [];
      const [, , , size, x, baseline] = it.transform as number[];
      // x-height band: line spacing never makes these touch, real overlaps do.
      return [{ str: it.str, l: x, r: x + it.width, b: baseline, t: baseline + size * 0.5 }];
    });
    const rawText = items.map((it) => ('str' in it ? it.str : '')).join('');
    if (letters(rawText) !== letters(previewPages[n - 1] ?? '')) {
      problems.push(`page ${n}: preview and PDF break at different places`);
    }
    const pageText = rawText.replace('Created with CareerPulse', '');
    all += pageText;
    if (!pageText.trim()) problems.push(`page ${n} is blank`);
    lines.push(...boxes.map((b) => lineText(b, boxes).replace(/\s+/g, '')));
    const min = MIN_MARGIN_MM * PT_PER_MM;
    for (const b of boxes) {
      if (b.l < min || b.r > width - min || b.b < min || b.t > height - min) {
        problems.push(`page ${n}: "${b.str}" is within ${MIN_MARGIN_MM}mm of the paper edge`);
      }
    }
    // A heading needs content below it, in its own column, on the same page.
    const headingText = new Set(headings.map(squash));
    for (const h of boxes) {
      if (!headingText.has(squash(lineText(h, boxes)))) continue;
      // One column: anything lower on the page follows it, or beside it for side headings.
      const single = cv && TEMPLATE_CONFIGS[cv.meta.templateId].layout === 'single-column';
      const followed = boxes.some((b) =>
        single
          ? b.t < h.b || (b.l > h.r + 10 && Math.abs(b.b - h.b) < 6)
          : b.t < h.b && b.l < h.r + 40 && b.r > h.l
      );
      if (!followed) problems.push(`page ${n}: heading "${lineText(h, boxes)}" is stranded at the bottom`);
    }
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const [a, b] = [boxes[i], boxes[j]];
        const w = Math.min(a.r, b.r) - Math.max(a.l, b.l);
        const h = Math.min(a.t, b.t) - Math.max(a.b, b.b);
        if (w > 1 && h > 0.5) problems.push(`page ${n}: "${a.str}" overlaps "${b.str}"`);
      }
    }
  }
  await doc.destroy();

  const text = squash(all);
  // Two-column templates may store a short contact sidebar first, never a whole page.
  if (cv && text.indexOf(squash(cv.personal.fullName)) > 60) {
    problems.push('the name is not stored first');
  }
  // Amber Strike lists references in its narrow sidebar, where long addresses have to wrap.
  if (cv && cv.meta.templateId !== 'amber-strike') {
    for (const { email } of cv.references) {
      if (email && !lines.some((l) => l.includes(email))) problems.push(`email is split: ${email}`);
    }
  }
  for (const s of new Set(expected)) {
    if (!text.includes(squash(s))) problems.push(`missing text: "${s}"`);
  }
  const leftover = all.match(/undefined|\[object|\bNaN\b|\{\{|\b\d{4}-\d{2}\b(?!-)|\(\s*\)/);
  if (leftover) problems.push(`leftover "${leftover[0]}"`);
  return problems;
}

// ---------------------------------------------------------------------------
// Rendering helpers
// ---------------------------------------------------------------------------

async function renderHtmlToPdfAndPng(
  html: string,
  outBase: string,
  expected: string[],
  cv?: CVData
): Promise<string[]> {
  // CVs go through the real export, which may shorten them a little to save a page.
  const pdf = cv
    ? await generateCVPdf(cv)
    : await generatePDFFromHtml(html, { pageSize: 'A4', printBg: true });
  await writeFile(`${outBase}.pdf`, pdf);

  const browser = await getBrowser();
  const page = await browser.newPage();
  const external = new Set<string>();
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) external.add(req.url());
  });
  await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 1.5 });
  await page.setContent(embedTemplateFonts(cv ? renderPagedPreviewHtml(cv) : withPreviewPages(html)), {
    waitUntil: 'load',
    timeout: 60000,
  });
  await page.waitForFunction(() => document.documentElement.dataset.pageCount, { timeout: 10000 });
  const headings = await page.$$eval('.doc-page:first-of-type h2', (els) =>
    els.map((el) => el.textContent ?? '')
  );
  // Text whose centre lies on each page: every page holds the whole document, shifted.
  const previewPages = await page.$$eval('.doc-page', (pages) =>
    pages.map((pageEl) => {
      const box = pageEl.getBoundingClientRect();
      const walker = document.createTreeWalker(pageEl, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      let text = '';
      while (walker.nextNode()) {
        const node = walker.currentNode as Text;
        for (let i = 0; i < node.length; i++) {
          range.setStart(node, i);
          range.setEnd(node, i + 1);
          const r = range.getBoundingClientRect();
          if (!r.width) continue;
          const x = (r.left + r.right) / 2;
          const y = (r.top + r.bottom) / 2;
          if (x > box.left && x < box.right && y > box.top && y < box.bottom) text += node.data[i];
        }
      }
      return text;
    })
  );
  const problems = await checkPdf(pdf, expected, headings, previewPages, cv);
  if (external.size) problems.push(`loaded from the network: ${[...external].join(', ')}`);
  // Not `fullPage`: on Linux, Chromium can stall for minutes when several tabs use it at once.
  const fullHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewport({ width: 794, height: fullHeight, deviceScaleFactor: 1.5 });
  const png = await page.screenshot({ type: 'png', captureBeyondViewport: false });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  if (overflow > 0) problems.push(`preview is ${overflow}px too wide`);
  await page.close();
  await writeFile(`${outBase}.png`, png);
  return problems;
}

let sofficeChecked = false;
let sofficeAvailable = false;

async function checkSoffice(): Promise<boolean> {
  if (sofficeChecked) return sofficeAvailable;
  sofficeChecked = true;
  try {
    await execFileAsync('soffice', ['--version']);
    sofficeAvailable = true;
  } catch {
    sofficeAvailable = false;
  }
  return sofficeAvailable;
}

async function convertDocxToPngViaSoffice(
  docxPath: string,
  outDir: string,
  baseName: string
): Promise<void> {
  if (!(await checkSoffice())) return;
  await execFileAsync('soffice', [
    '--headless',
    '--convert-to',
    'pdf',
    '--outdir',
    outDir,
    docxPath,
  ]);
  const pdfPath = path.join(outDir, `${baseName}.pdf`);
  if (!existsSync(pdfPath)) return;
  // Rasterize page 1 of the converted PDF to PNG via pdftoppm if present,
  // else leave the PDF as the visual artifact for this docx.
  try {
    await execFileAsync('pdftoppm', [
      '-png',
      '-r',
      '110',
      '-singlefile',
      pdfPath,
      path.join(outDir, `${baseName}-docx`),
    ]);
  } catch {
    /* pdftoppm not available — the converted PDF is still there to inspect */
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

/** Runs `jobs` a few at a time; each one drives its own browser tab. */
async function runPool(jobs: (() => Promise<void>)[], size = 6): Promise<void> {
  const queue = [...jobs];
  await Promise.all(
    Array.from({ length: size }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) await job();
    })
  );
}

async function main() {
  const filter = process.argv[2] ?? '';
  const cvDir = path.join(OUT_DIR, 'cv');
  const clDir = path.join(OUT_DIR, 'cover-letter');
  await mkdir(cvDir, { recursive: true });
  await mkdir(clDir, { recursive: true });
  // Start shared resources once, before the parallel jobs race to create them.
  await Promise.all([getBrowser(), ensurePdfjsServerReady(), checkSoffice()]);

  let failed = 0;
  async function renderCase(
    dir: string,
    name: string,
    html: () => string | Promise<string>,
    expected: string[],
    docx: () => Promise<Buffer>,
    cv?: CVData
  ) {
    const outBase = path.join(dir, name);
    let problems: string[];
    try {
      problems = await renderHtmlToPdfAndPng(await html(), outBase, expected, cv);
      const docxPath = `${outBase}.docx`;
      await writeFile(docxPath, await docx());
      await convertDocxToPngViaSoffice(docxPath, dir, name);
    } catch (e) {
      problems = [String(e)];
    }
    if (problems.length) failed++;
    console.log([`${problems.length ? 'FAIL' : 'OK  '} ${name}`, ...problems].join('\n       '));
  }

  const jobs: (() => Promise<void>)[] = [];
  for (const { name: datasetName, build } of CV_DATASETS) {
    for (const templateId of ALL_TEMPLATE_IDS) {
      const name = `${templateId}__${datasetName}`;
      if (!name.includes(filter)) continue;
      const cvData = build();
      cvData.meta.templateId = templateId;
      // The editor resets the order to the template's own when it is picked.
      cvData.meta.sectionOrder = [...TEMPLATE_CONFIGS[templateId].sectionOrder];
      jobs.push(() =>
        renderCase(cvDir, name, () => renderUnifiedHtml(cvData), expectedCvText(cvData), () =>
          generateCVDocx(cvData),
          cvData
        )
      );
    }
  }
  for (const datasetName of CL_DATASETS) {
    for (const templateId of CL_TEMPLATE_IDS) {
      const name = `${templateId}__${datasetName}`;
      if (!name.includes(filter)) continue;
      const vars = clVars(datasetName, templateId);
      const templatePath = path.join(process.cwd(), 'templates', 'cover-letter', `${templateId}.html`);
      const expected = [
        vars.applicant_name,
        vars.company_name,
        vars.salutation,
        vars.closing,
        ...vars.cover_letter_body.split('\n'),
      ].filter((v) => v.trim());
      jobs.push(() =>
        renderCase(
          clDir,
          name,
          async () => renderCoverLetterPageHtml(await readFile(templatePath, 'utf-8'), vars, 'free'),
          expected,
          () => generateCoverLetterDocx(templateId, vars)
        )
      );
    }
  }

  console.log(`Rendering ${jobs.length} documents...`);
  await runPool(jobs);
  console.log(`\n${jobs.length - failed} passed, ${failed} failed`);
  if (failed) process.exitCode = 1;

  const sofficeOk = await checkSoffice();
  console.log(
    sofficeOk
      ? 'soffice found — DOCX files were also converted to PDF/PNG.'
      : 'soffice not found on PATH — DOCX files were written but not rasterized; inspect the .docx files directly or install LibreOffice.'
  );
  console.log(`Gallery written to ${OUT_DIR}`);

  await closePdfBrowser();
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
