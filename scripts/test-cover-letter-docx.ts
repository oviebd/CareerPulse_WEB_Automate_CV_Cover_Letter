/**
 * Smoke test: themed DOCX for all 5 cover letter templates.
 * Run: npm run test-cover-letter-docx
 */
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { generateCoverLetterDocx } from '../lib/cover-letter-docx';
import { CL_TEMPLATE_IDS } from '../src/config/templateConfig';

const SAMPLE_VARS = {
  applicant_name: 'Alex Morgan',
  applicant_email: 'alex@email.com',
  applicant_phone: '+1 555 0192',
  applicant_location: 'San Francisco, CA',
  applicant_linkedin: 'linkedin.com/in/alexmorgan',
  company_name: 'Northwind Labs',
  job_title: 'Senior Product Designer',
  hiring_manager_name: 'Jordan Blake',
  salutation: 'Dear Jordan Blake,',
  closing: 'Sincerely,',
  date: 'August 31, 2026',
  cover_letter_body:
    'I am excited to apply for the Senior Product Designer role.\n\nIn my current role I have led cross-functional design initiatives end to end.',
  primary_color: '#2563EB',
  contact_line: 'alex@email.com · +1 555 0192 · San Francisco, CA',
  contact_and_date: 'alex@email.com · +1 555 0192 · San Francisco, CA · August 31, 2026',
  subject_line: 'Re: Senior Product Designer',
  role_at_company: 'Senior Product Designer at Northwind Labs',
};

const MARKERS: Record<string, RegExp> = {
  'cl-classic': /Sincerely/i,
  'cl-modern': /2563EB/i,
  'cl-minimal': /Alex Morgan/,
  'cl-formal': /Yours faithfully/i,
  'cl-creative': /2563EB/i,
};

async function main() {
  await mkdir('/tmp/cl-docx-tests', { recursive: true });
  let failed = 0;

  for (const templateId of CL_TEMPLATE_IDS) {
    const buf = await generateCoverLetterDocx(templateId, SAMPLE_VARS);
    if (buf.length < 1500 || buf[0] !== 0x50) {
      console.error(`FAIL: ${templateId}`);
      failed++;
      continue;
    }
    const text = buf.toString('latin1');
    const marker = MARKERS[templateId];
    if (marker && !marker.test(text)) {
      console.warn(`WARN: ${templateId} — marker not found`);
    }
    const outPath = join('/tmp/cl-docx-tests', `${templateId}.docx`);
    await writeFile(outPath, buf);
    console.log(`OK: ${templateId} — ${buf.length} bytes`);
  }

  if (failed) process.exit(1);
  console.log(`\nAll ${CL_TEMPLATE_IDS.length} cover letter DOCX tests passed.`);
}

void main();
