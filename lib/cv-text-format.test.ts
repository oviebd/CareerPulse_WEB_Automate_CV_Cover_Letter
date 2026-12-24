import { describe, expect, it } from 'vitest';
import type { CVData } from '@/types';
import { getSampleCVData } from '@/lib/cv-sample-data';
import {
  carryTextFormats,
  fieldAt,
  followEdit,
  marksFor,
  parseTextFormats,
  plainText,
  pruneTextFormats,
  safeTextLink,
  setStyle,
  styledSegments,
  toggleStyle,
  withMarks,
  withStyledText,
} from '@/lib/cv-text-format';
import { cvDataToFormSlices, formSlicesToCvData } from '@/lib/cv-form-slices';
import { universalToProfilePayload } from '@/lib/cv-universal-bridge';
import { migrateLegacyCVData } from '@/src/utils/cvDefaults';
import { writeCvText } from '@/lib/cv-on-page-edit';

const PATH = 'experience.0.bullets.0';
const TEXT = 'Led a team of five';

function cv(): CVData {
  const base = writeCvText(getSampleCVData('#2563EB') as CVData, PATH, TEXT);
  return withMarks(base, PATH, TEXT, [{ from: 0, to: 3, bold: true }]);
}

describe('marks', () => {
  it('switches a style on and off for part of a text', () => {
    const on = toggleStyle(10, [], 2, 5, 'bold');
    expect(on).toEqual([{ from: 2, to: 5, bold: true }]);
    expect(toggleStyle(10, on, 2, 5, 'bold')).toEqual([]);
    expect(toggleStyle(10, on, 0, 5, 'bold')).toEqual([{ from: 0, to: 5, bold: true }]);
    expect(toggleStyle(10, on, 3, 4, 'bold')).toEqual([
      { from: 2, to: 3, bold: true },
      { from: 4, to: 5, bold: true },
    ]);
  });

  it('follows edits before, inside and after a mark', () => {
    const marks = [{ from: 4, to: 8, bold: true }];
    expect(followEdit('The best one', 'Is the best one', marks)).toEqual([{ from: 7, to: 11, bold: true }]);
    expect(followEdit('The best one', 'The bezzst one', marks)).toEqual([{ from: 4, to: 10, bold: true }]);
    expect(followEdit('The best one', 'The best one!', marks)).toEqual(marks);
    expect(followEdit('The best one', '', marks)).toEqual([]);
  });

  it('only links to web and email addresses', () => {
    expect(safeTextLink('example.com/a')).toBe('https://example.com/a');
    expect(safeTextLink('me@example.com')).toBe('mailto:me@example.com');
    expect(safeTextLink('http://x.com')).toBe('http://x.com');
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'x" onclick="y', 'hello', '//x']) {
      expect(safeTextLink(bad)).toBe('');
    }
    expect(setStyle(4, [], 0, 4, { href: 'javascript:alert(1)' })).toEqual([]);
  });
});

describe('formats in the CV', () => {
  it('survive saving and loading, normal and job-tailored', () => {
    const data = cv();
    const row = migrateLegacyCVData(JSON.parse(JSON.stringify(universalToProfilePayload(data))));
    expect(marksFor(row, PATH, TEXT)).toEqual([{ from: 0, to: 3, bold: true }]);
    const job = migrateLegacyCVData(JSON.parse(JSON.stringify(data)));
    expect(marksFor(job, PATH, TEXT)).toEqual([{ from: 0, to: 3, bold: true }]);
  });

  it('stay with the text when entries are reordered or edited in the form', () => {
    const data = cv();
    const design = { preferred_template_id: 'classic', accent_color: '#2563EB', font_family: 'Inter' };
    const slices = cvDataToFormSlices(data);
    const moved = formSlicesToCvData(data, { ...slices, experience: [...slices.experience].reverse() }, design);
    const last = moved.experience.length - 1;
    expect(marksFor(moved, `experience.${last}.bullets.0`, TEXT)).toHaveLength(1);
    slices.experience[0].bullets = [`Also ${TEXT}`, ...slices.experience[0].bullets.slice(1)];
    const edited = formSlicesToCvData(data, slices, design);
    expect(marksFor(edited, PATH, `Also ${TEXT}`)).toEqual([{ from: 5, to: 8, bold: true }]);
  });

  it('are forgotten with their text', () => {
    expect(pruneTextFormats(writeCvText(cv(), PATH, 'Other')).textFormats).toBeUndefined();
    expect(carryTextFormats(cv(), { ...cv(), experience: [] }).textFormats).toBeUndefined();
  });

  it('ignore malformed saved data', () => {
    expect(parseTextFormats('x')).toBeUndefined();
    expect(parseTextFormats([null, { field: 'a' }, { field: 'a', text: 'b', marks: [{ from: 'x' }] }])).toBeUndefined();
    expect(
      parseTextFormats([{ field: 'a', text: 'abc', marks: [{ from: -4, to: 99, bold: true, href: 'javascript:x' }] }])
    ).toEqual([{ field: 'a', text: 'abc', marks: [{ from: 0, to: 3, bold: true }] }]);
  });

  it('are put into the text only for rendering', () => {
    const styled = withStyledText(cv());
    const text = styled.experience[0].bullets[0];
    expect(plainText(text)).toBe(TEXT);
    expect(styledSegments(text)).toEqual([
      { text: 'Led', style: { bold: true } },
      { text: ' a team of five', style: {} },
    ]);
    expect(styled.textFormats).toBeUndefined();
    expect(fieldAt(cv(), PATH)).toBe(`experience.#${cv().experience[0].id}.bullets.*`);
  });
});
