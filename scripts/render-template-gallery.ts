/**
 * Visual regression harness: renders every CV template and every cover
 * letter template to PDF + PNG under tmp/gallery/, for a handful of
 * datasets (sample / long / sparse). Also renders the DOCX output of each
 * to PDF/PNG via LibreOffice (`soffice`) when it's available on PATH.
 *
 * Run: npm run render-gallery
 */
import { mkdir, writeFile, readFile } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import {
  closePdfBrowser,
  generatePDFFromHtml,
  getBrowser,
  renderUnifiedHtml,
} from '../src/services/pdfRenderer';
import { generateCVDocx } from '../lib/cv-docx';
import { getSampleCVData } from '../lib/cv-sample-data';
import { ALL_TEMPLATE_IDS, CL_TEMPLATE_IDS } from '../src/config/templateConfig';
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

const CV_DATASETS: { name: string; build: () => CVData }[] = [
  { name: 'sample', build: () => getSampleCVData('#2563EB') },
  { name: 'long', build: longCvData },
  { name: 'sparse', build: sparseCvData },
];

// ---------------------------------------------------------------------------
// Cover letter datasets
// ---------------------------------------------------------------------------

function clVars(kind: 'sample' | 'sparse', templateId: string) {
  if (kind === 'sample') {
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

const CL_DATASETS: { name: 'sample' | 'sparse' }[] = [{ name: 'sample' }, { name: 'sparse' }];

// ---------------------------------------------------------------------------
// Rendering helpers
// ---------------------------------------------------------------------------

async function renderHtmlToPdfAndPng(
  html: string,
  outBase: string
): Promise<void> {
  const pdf = await generatePDFFromHtml(html, { pageSize: 'A4', printBg: true });
  await writeFile(`${outBase}.pdf`, pdf);

  const browser = await getBrowser();
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'load', timeout: 60000 });
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 1.5 });
  const png = await page.screenshot({ type: 'png', fullPage: true });
  await page.close();
  await writeFile(`${outBase}.png`, png);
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

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const cvDir = path.join(OUT_DIR, 'cv');
  const clDir = path.join(OUT_DIR, 'cover-letter');
  await mkdir(cvDir, { recursive: true });
  await mkdir(clDir, { recursive: true });

  console.log(`Rendering ${ALL_TEMPLATE_IDS.length} CV templates x ${CV_DATASETS.length} datasets...`);
  for (const { name: datasetName, build } of CV_DATASETS) {
    const base = build();
    for (const templateId of ALL_TEMPLATE_IDS) {
      const cvData: CVData = {
        ...base,
        meta: { ...base.meta, templateId },
      };
      const html = renderUnifiedHtml(cvData);
      const outBase = path.join(cvDir, `${templateId}__${datasetName}`);
      try {
        await renderHtmlToPdfAndPng(html, outBase);
        console.log(`OK  cv/${templateId}__${datasetName}`);
      } catch (e) {
        console.error(`FAIL cv/${templateId}__${datasetName}`, e);
      }

      // DOCX -> (optionally) PDF/PNG via soffice
      try {
        const docx = await generateCVDocx(cvData);
        const docxPath = `${outBase}.docx`;
        await writeFile(docxPath, docx);
        await convertDocxToPngViaSoffice(docxPath, cvDir, `${templateId}__${datasetName}`);
      } catch (e) {
        console.error(`FAIL cv-docx/${templateId}__${datasetName}`, e);
      }
    }
  }

  console.log(`Rendering ${CL_TEMPLATE_IDS.length} cover letter templates x ${CL_DATASETS.length} datasets...`);
  for (const { name: datasetName } of CL_DATASETS) {
    for (const templateId of CL_TEMPLATE_IDS) {
      const vars = clVars(datasetName, templateId);
      const templatePath = path.join(
        process.cwd(),
        'templates',
        'cover-letter',
        `${templateId}.html`
      );
      const templateHtml = await readFile(templatePath, 'utf-8');
      const html = renderCoverLetterPageHtml(templateHtml, vars, 'free');
      const outBase = path.join(clDir, `${templateId}__${datasetName}`);
      try {
        await renderHtmlToPdfAndPng(html, outBase);
        console.log(`OK  cl/${templateId}__${datasetName}`);
      } catch (e) {
        console.error(`FAIL cl/${templateId}__${datasetName}`, e);
      }

      try {
        const docx = await generateCoverLetterDocx(templateId, vars);
        const docxPath = `${outBase}.docx`;
        await writeFile(docxPath, docx);
        await convertDocxToPngViaSoffice(docxPath, clDir, `${templateId}__${datasetName}`);
      } catch (e) {
        console.error(`FAIL cl-docx/${templateId}__${datasetName}`, e);
      }
    }
  }

  const sofficeOk = await checkSoffice();
  console.log(
    sofficeOk
      ? 'soffice found — DOCX files were also converted to PDF/PNG.'
      : 'soffice not found on PATH — DOCX files were written but not rasterized; inspect the .docx files directly or install LibreOffice.'
  );
  console.log(`\nGallery written to ${OUT_DIR}`);

  await closePdfBrowser();
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
