import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import type { CVData } from '@/types';
import type { TemplateId } from '@/src/types/cv.types';
import {
  cleanPageText,
  pageTextIsCurrent,
  readCvText,
  writeCvText,
} from '@/lib/cv-on-page-edit';
import { bulletSources } from '@/lib/cv-bullets';
import { getSampleCVData } from '@/lib/cv-sample-data';
import { ALL_TEMPLATE_IDS } from '@/src/config/templateConfig';
import { renderUnifiedHtml } from '@/src/services/pdfRenderer';

/** Runs the page's own scripts and returns the CV markup they produce. */
function markup(html: string): string {
  const root = { innerHTML: '' };
  const window: Record<string, unknown> = {};
  const context = vm.createContext({
    window,
    document: {
      getElementById: () => root,
      body: {},
      documentElement: { style: { setProperty: () => undefined } },
    },
  });
  for (const [, code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) vm.runInContext(code, context);
  return root.innerHTML;
}

function fields(html: string): { path: string; text: string }[] {
  const decode = (s: string) =>
    s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  return [...html.matchAll(/<cv-e data-p="([^"]+)"[^>]*>([\s\S]*?)<\/cv-e>/g)].map((m) => ({
    path: m[1],
    text: decode(m[2].replace(/<[^>]+>/g, '')),
  }));
}

/** Sample CV plus the untidy data real people have. */
function cvFor(templateId: TemplateId): CVData {
  const cv = structuredClone(getSampleCVData('#2563EB')) as CVData;
  cv.meta.templateId = templateId;
  cv.postalAddress = '1 Main St <Flat 2> & "Co"';
  cv.summary = 'First line\nSecond line';
  cv.interests = ['', 'Chess', '  ', 'Running'];
  cv.experience[0].bullets = ['', '• Signed bullet', 'Two\nlines', 'Plain bullet'];
  cv.experience[1] = { ...cv.experience[1], company: '', role: 'Freelancer', remote: true };
  cv.skills = [
    {
      id: 'g',
      category: 'soft-skills',
      displayOrder: 0,
      items: [
        { id: 'a', name: '', rating: 3 },
        { id: 'b', name: 'Listening', rating: 3 },
      ],
    },
    ...cv.skills,
  ];
  cv.custom = [
    { id: 'c', title: 'Talks', items: [{ heading: 'A talk', bullets: ['', 'Said things'] }] },
  ];
  return cv;
}

describe('editable marks in the templates', () => {
  it.each(ALL_TEMPLATE_IDS)('%s: marks point at the text they wrap', (id) => {
    const cv = cvFor(id);
    const plain = markup(renderUnifiedHtml(cv));
    const editable = markup(renderUnifiedHtml(cv, { editable: true }));

    expect(plain).toContain('cv-section');
    expect(plain).not.toContain('cv-e');
    const unmarked = editable
      .replace(/<\/?cv-[el]\b[^>]*>/g, '')
      .replace(/ data-(?:sec|contact|dates|pick|split|nth)="[^"]*"/g, '');
    expect(unmarked).toBe(plain);
    for (const sec of ['header', 'experience', 'education', 'skills']) {
      expect(editable).toContain(`data-sec="${sec}"`);
    }
    expect(editable).toContain('data-dates="experience.0"');
    expect(editable).toContain('data-contact="email"');

    const found = fields(editable);
    expect(found.filter((f) => !pageTextIsCurrent(cv, f.path, f.text))).toEqual([]);
    const paths = found.map((f) => f.path);
    // Labels such as "Technologies:" repeat; everything else is on the page once.
    const own = paths.filter((path) => !path.startsWith('labels.'));
    expect(new Set(own).size).toBe(own.length);
    expect(paths).toEqual(
      expect.arrayContaining([
        'personal.fullName',
        'personal.email',
        'postalAddress',
        'summary',
        'experience.0.bullets.1',
        'experience.0.bullets.3',
        'experience.1.role',
        'interests.3',
        'skills.0.items.1.name',
        'custom.0.title',
        'custom.0.items.0.bullets.1',
      ])
    );
    // One saved bullet shown as two: a click takes them apart first.
    expect(paths).not.toContain('experience.0.bullets.2');
    expect(editable).toContain('data-split="experience.0.bullets"');
    // A label the template rewrites, and words it adds itself.
    expect(paths).toContain('skills.0.category');
    expect(paths).toContain('labels.skills');
  });
});

describe('bulletSources', () => {
  it('keeps each bullet’s place in the saved list', () => {
    expect(bulletSources(['', 'a', 'b\nc', '- d'])).toEqual([1, null, null, 3]);
  });
});

describe('writing an edit back', () => {
  const cv = cvFor('classic');

  it('changes only that text and leaves the original alone', () => {
    const next = writeCvText(cv, 'experience.0.bullets.3', 'New');
    expect(readCvText(next, 'experience.0.bullets.3')).toBe('New');
    expect(readCvText(cv, 'experience.0.bullets.3')).toBe('Plain bullet');
    expect(Array.isArray(next.experience[0].bullets)).toBe(true);
    expect(next.experience[1]).toBe(cv.experience[1]);
    expect(next.education).toBe(cv.education);
  });

  it('ignores paths that lead nowhere or to something that is not text', () => {
    for (const path of ['experience.99.role', 'experience', 'experience.0.remote', '__proto__.x', 'a..b', '']) {
      expect(writeCvText(cv, path, 'x')).toBe(cv);
    }
  });

  it('notices when the page is out of date', () => {
    const moved = { ...cv, experience: [...cv.experience].reverse() };
    expect(pageTextIsCurrent(cv, 'experience.0.company', cv.experience[0].company)).toBe(true);
    expect(pageTextIsCurrent(moved, 'experience.0.company', cv.experience[0].company)).toBe(false);
  });

  it('accepts a bullet with or without its sign', () => {
    expect(pageTextIsCurrent(cv, 'experience.0.bullets.1', 'Signed bullet')).toBe(true);
    expect(pageTextIsCurrent(cv, 'experience.0.bullets.1', '• Signed bullet')).toBe(true);
  });
});

describe('cleanPageText', () => {
  it('keeps line breaks only where they are allowed', () => {
    expect(cleanPageText(' a\u00a0b \n c ', false)).toBe('a b c');
    expect(cleanPageText('a \r\n\nb\u00a0', true)).toBe('a\n\nb');
  });
});
