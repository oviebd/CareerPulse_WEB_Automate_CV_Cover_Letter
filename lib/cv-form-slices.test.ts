import { describe, expect, it } from 'vitest';
import { createEmptyCVData, migrateLegacyCVData } from '@/src/utils/cvDefaults';
import { universalToProfilePayload } from '@/lib/cv-universal-bridge';
import {
  cvDataToFormSlices,
  formSlicesToCvData,
  type FormSlices,
} from '@/lib/cv-form-slices';
import { generateId } from '@/lib/utils';

const design = {
  preferred_template_id: 'classic',
  accent_color: '#2563EB',
  font_family: 'Inter',
};

function roundTripLinks(slices: Partial<FormSlices>) {
  const base = cvDataToFormSlices(createEmptyCVData());
  const merged: FormSlices = { ...base, ...slices };
  const prev = createEmptyCVData();
  const cv = formSlicesToCvData(prev, merged, design);
  return cvDataToFormSlices(cv).links;
}

describe('cv-form-slices extra profile links', () => {
  it('keeps an empty row after Add link round-trip', () => {
    const emptyRow = { id: generateId(), label: '', url: '' };
    const links = roundTripLinks({ links: [emptyRow] });
    expect(links).toHaveLength(1);
    expect(links[0].id).toBe(emptyRow.id);
    expect(links[0].label).toBe('');
    expect(links[0].url).toBe('');
  });

  it('preserves custom labels in personal.links.other', () => {
    const row = {
      id: generateId(),
      label: 'Twitter',
      url: 'https://x.com/me',
    };
    const prev = createEmptyCVData();
    const slices = {
      ...cvDataToFormSlices(prev),
      links: [row],
    };
    const cv = formSlicesToCvData(prev, slices, design);
    expect(cv.personal.links.other).toEqual([
      { id: row.id, label: 'Twitter', url: 'https://x.com/me' },
    ]);
    expect(roundTripLinks({ links: [row] })).toEqual([row]);
  });

  it('rebuilds legacy named-key-only CVs for the Header list', () => {
    const cv = createEmptyCVData();
    cv.personal.links.portfolio = 'https://portfolio.example';
    cv.personal.links.orcid = 'https://orcid.org/0000';
    const links = cvDataToFormSlices(cv).links;
    expect(links).toHaveLength(2);
    expect(links.map((l) => l.label).sort()).toEqual(['ORCID', 'Portfolio']);
  });
});

describe('cv-form-slices keeps what the editor cannot infer', () => {
  function edit(cv: ReturnType<typeof createEmptyCVData>) {
    return formSlicesToCvData(cv, cvDataToFormSlices(cv), design);
  }

  it('keeps every language level through an edit', () => {
    const cv = createEmptyCVData();
    const levels = ['native', 'fluent', 'advanced', 'intermediate', 'basic'] as const;
    cv.languages = levels.map((proficiency) => ({ name: proficiency, proficiency }));
    expect(edit(cv).languages.map((l) => l.proficiency)).toEqual(levels);
  });

  it('keeps "still going" on education and projects through edit, save and load', () => {
    const cv = createEmptyCVData();
    cv.education = [
      { id: 'e1', institution: 'X', degree: 'BSc', field: '', startDate: '2024-09', endDate: '', current: true },
    ];
    cv.projects = [
      { id: 'p1', name: 'Y', role: '', description: '', bullets: [], technologies: [], links: [], startDate: '2023-05', current: true, featured: false },
    ];
    cv.research = [
      { id: 'r1', title: 'Z', institution: '', role: '', startDate: '2022-01', endDate: '', current: true, description: '' },
    ];
    cv.volunteer = [
      { id: 'v1', organization: 'V', role: '', startDate: '2021-01', endDate: '', current: true, description: '' },
    ];
    const loaded = migrateLegacyCVData(universalToProfilePayload(edit(cv)));
    expect(loaded.education[0].current).toBe(true);
    expect(loaded.projects[0].current).toBe(true);
    expect(loaded.research[0].current).toBe(true);
    expect(loaded.volunteer[0].current).toBe(true);
  });
});
