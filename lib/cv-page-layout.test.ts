import { describe, expect, it } from 'vitest';
import type { CVData } from '@/types';
import type { TemplateId } from '@/src/types/cv.types';
import { getSampleCVData } from '@/lib/cv-sample-data';
import {
  canMoveSection,
  contactDetails,
  hiddenContacts,
  moveContact,
  moveSection,
  parsePageLayout,
  resolvePageLayout,
  sectionIsOnPage,
  setColumns,
  setContactHidden,
  setSectionSide,
  shownContacts,
  withoutHiddenContacts,
} from '@/lib/cv-page-layout';
import { cvDataToFormSlices, formSlicesToCvData } from '@/lib/cv-form-slices';
import { universalToProfilePayload } from '@/lib/cv-universal-bridge';
import { ALL_TEMPLATE_IDS, TEMPLATE_CONFIGS } from '@/src/config/templateConfig';
import { migrateLegacyCVData } from '@/src/utils/cvDefaults';

const sample = () => structuredClone(getSampleCVData('#2563EB')) as CVData;
const shown = (cv: CVData, keys: string[]) => keys.filter((k) => sectionIsOnPage(cv, k));

describe('page layout', () => {
  it.each(ALL_TEMPLATE_IDS)('%s: every section is in exactly one column', (id) => {
    for (const cv of [sample(), setColumns(sample(), id, 'right'), setColumns(sample(), id, 'one')]) {
      const { main, side } = resolvePageLayout(cv, id);
      expect([...main, ...side].sort()).toEqual(
        TEMPLATE_CONFIGS[id].sectionOrder.filter((k) => k !== 'personal').sort()
      );
    }
  });

  it('moves a section past hidden and empty ones', () => {
    let cv: CVData = { ...sample(), sectionVisibility: { projects: false } };
    const before = shown(cv, resolvePageLayout(cv, 'classic').main);
    const i = before.indexOf('experience');
    cv = moveSection(cv, 'classic', 'experience', 1);
    const after = shown(cv, resolvePageLayout(cv, 'classic').main);
    expect(after.indexOf('experience')).toBe(i + 1);
    expect(shown(moveSection(cv, 'classic', 'experience', -1), resolvePageLayout(moveSection(cv, 'classic', 'experience', -1), 'classic').main)).toEqual(before);
    expect(canMoveSection(cv, 'classic', after[0], -1)).toBe(false);
  });

  it('gives a one-column CV a side column when a section goes there, and takes it away again', () => {
    const cv = setSectionSide(sample(), 'classic', 'education', true);
    expect(resolvePageLayout(cv, 'classic')).toMatchObject({ columns: 'left', side: ['education'] });
    expect(resolvePageLayout(setSectionSide(cv, 'classic', 'education', false), 'classic').columns).toBe('one');
  });

  it('leaves templates with their own columns alone', () => {
    const id: TemplateId = 'midnight-pro';
    const cv = sample();
    expect(setSectionSide(cv, id, 'education', true)).toBe(cv);
    expect(canMoveSection(cv, id, 'skills', 1)).toBe(false);
  });

  it('survives template changes, form edits, saving and loading', () => {
    const cv = moveSection(setColumns(sample(), 'classic', 'right'), 'classic', 'experience', 1);
    const design = { preferred_template_id: 'modern', accent_color: '#2563EB', font_family: 'Inter' };
    const edited = formSlicesToCvData(cv, cvDataToFormSlices(cv), design);
    expect(edited.pageLayout).toEqual(cv.pageLayout);
    expect(migrateLegacyCVData(universalToProfilePayload(edited)).pageLayout).toEqual(cv.pageLayout);
    expect(migrateLegacyCVData(JSON.parse(JSON.stringify(edited))).pageLayout).toEqual(cv.pageLayout);
    expect(migrateLegacyCVData(universalToProfilePayload(sample())).pageLayout).toBeUndefined();
  });

  it('drops malformed saved layouts', () => {
    expect(parsePageLayout({ columns: 'x', sideSections: 'y' })).toBeUndefined();
    expect(parsePageLayout({ sideWidth: 900, sideSections: ['skills', '<b>', 'personal'] })).toEqual({
      sideWidth: 42,
      sideSections: ['skills'],
    });
  });
});

describe('contact details', () => {
  it('can be reordered, hidden and shown again', () => {
    const cv = sample();
    const keys = contactDetails(cv).map((c) => c.key);
    expect(keys.slice(0, 2)).toEqual(['email', 'phone']);
    expect(shownContacts(moveContact(cv, 'email', 1)).map((c) => c.key).slice(0, 2)).toEqual(['phone', 'email']);
    const hidden = setContactHidden(cv, 'phone', true);
    expect(shownContacts(hidden).some((c) => c.key === 'phone')).toBe(false);
    expect(hiddenContacts(hidden).map((c) => c.key)).toEqual(['phone']);
    expect(withoutHiddenContacts(hidden).personal.phone).toBe('');
    expect(hidden.personal.phone).toBe(cv.personal.phone);
    expect(hiddenContacts(setContactHidden(hidden, 'phone', false))).toEqual([]);
  });
});
