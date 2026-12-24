import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import type { CVData } from '@/types';
import { generateCVDocx } from '@/lib/cv-docx';
import { moveContact, setColumns, setContactHidden } from '@/lib/cv-page-layout';
import { withMarks } from '@/lib/cv-text-format';
import { getSampleCVData } from '@/lib/cv-sample-data';

async function wordXml(cv: CVData): Promise<string> {
  const zip = await JSZip.loadAsync(await generateCVDocx(cv));
  return zip.file('word/document.xml')!.async('string');
}

const sample = () => structuredClone(getSampleCVData('#2563EB')) as CVData;
const text = (xml: string) => xml.replace(/<[^>]+>/g, '');

describe('Word export', () => {
  it('keeps bold text and links', async () => {
    const cv = sample();
    const bullet = cv.experience[0].bullets[0];
    const xml = await wordXml(
      withMarks(cv, 'experience.0.bullets.0', bullet, [
        { from: 0, to: 5, bold: true },
        { from: 6, to: 9, href: 'https://example.com' },
      ])
    );
    expect(xml).toMatch(new RegExp(`<w:b/>(?:(?!</w:r>).)*${bullet.slice(0, 5)}</w:t>`));
    expect(xml).toMatch(new RegExp(`<w:hyperlink(?:(?!</w:hyperlink>).)*>${bullet.slice(6, 9)}</w:t>`));
    expect(text(xml)).toContain(bullet.replace(/&/g, '&amp;'));
    expect(xml).not.toMatch(/[\ue000-\ue01f]/);
  });

  it('follows columns, contact order and hidden contact details', async () => {
    const plain = await wordXml(sample());
    const left = await wordXml(setColumns(sample(), 'classic', 'left'));
    const right = await wordXml(setColumns(sample(), 'classic', 'right'));
    expect(plain).not.toContain('<w:tbl>');
    expect(text(left).indexOf('SKILLS')).toBeLessThan(text(left).indexOf('SUMMARY'));
    expect(text(right).indexOf('SKILLS')).toBeGreaterThan(text(right).indexOf('SUMMARY'));

    const { email, phone } = sample().personal;
    const moved = text(await wordXml(moveContact(sample(), 'email', 1)));
    expect(moved.indexOf(phone)).toBeLessThan(moved.indexOf(email));
    const hidden = text(await wordXml(setContactHidden(sample(), 'phone', true)));
    expect(hidden).toContain(email);
    expect(hidden).not.toContain(phone);
  });
});
