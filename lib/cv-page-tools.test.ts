import type { TemplateId } from '@/src/types/cv.types';
import { describe, expect, it } from 'vitest';
import type { CVData } from '@/types';
import { getSampleCVData } from '@/lib/cv-sample-data';
import {
  addEntry,
  addSkill,
  appendBullet,
  dropBlankDraft,
  insertBullet,
  itemPathOf,
  pathAfterRemoval,
  removeItem,
  withHints,
} from '@/lib/cv-new-entry';
import {
  datedEntryOf,
  joinDate,
  readEntryDates,
  splitDate,
  writeEntryDates,
} from '@/lib/cv-entry-dates';
import { toolsFor } from '@/lib/cv-page-tools';
import { readCvText, writeCvText } from '@/lib/cv-on-page-edit';

const cv = getSampleCVData('#2563EB') as CVData;
const jobs = cv.experience.length;

describe('adding and removing on the page', () => {
  it('adds a job below the selected one, and removes it when nothing was typed', () => {
    const added = addEntry(cv, 'experience', 0);
    expect(added.path).toBe('experience.1');
    expect(added.cv.experience).toHaveLength(jobs + 1);
    expect(added.cv.experience[2]).toBe(cv.experience[1]);
    expect(dropBlankDraft(added.cv, added.path).experience).toEqual(cv.experience);

    const typed = writeCvText(added.cv, 'experience.1.role', 'Cook');
    expect(dropBlankDraft(typed, added.path)).toBe(typed);
  });

  it('shows hints only in the new entry, and never saves them', () => {
    const added = addEntry(cv, 'experience', 0);
    const shown = withHints(added.cv, added.path);
    expect(readCvText(shown, 'experience.1.role')).not.toBe('');
    expect(readCvText(added.cv, 'experience.1.role')).toBe('');
    expect(shown.experience[0]).toBe(cv.experience[0]);
  });

  it('adds to every kind of list', () => {
    for (const section of [
      'education', 'projects', 'publications', 'research', 'certifications', 'awards',
      'volunteer', 'languages', 'references', 'custom', 'interests',
    ] as const) {
      const empty = { ...cv, [section]: [] };
      const added = addEntry(empty, section);
      expect(added.path).toBe(`${section}.0`);
      expect(dropBlankDraft(added.cv, added.path)[section]).toEqual([]);
    }
  });

  it('puts a skill after the selected one', () => {
    const added = addSkill(cv, 0, 0);
    expect(added.path).toBe('skills.0.items.1.name');
    expect(added.cv.skills[0].items[2]).toEqual(cv.skills[0].items[1]);
    expect(removeItem(added.cv, itemPathOf(added.path)!).skills).toEqual(cv.skills);
  });

  it('splits, adds and uses up bullets', () => {
    const inserted = insertBullet(cv, 'experience.0.bullets.0', 'New');
    expect(inserted.path).toBe('experience.0.bullets.1');
    expect(inserted.cv.experience[0].bullets[1]).toBe('New');
    expect(inserted.cv.experience[0].bullets).toHaveLength(cv.experience[0].bullets.length + 1);

    const none = { ...cv, experience: [{ ...cv.experience[0], bullets: [] }] };
    const first = appendBullet(none, 'experience.0');
    expect(first.path).toBe('experience.0.bullets.0');
    expect(appendBullet(first.cv, 'experience.0').cv).toBe(first.cv);
  });

  it('knows where a text is after something above it is gone', () => {
    expect(pathAfterRemoval('experience.2.role', 'experience.1')).toBe('experience.1.role');
    expect(pathAfterRemoval('experience.0.role', 'experience.1')).toBe('experience.0.role');
    expect(pathAfterRemoval('experience.1.role', 'experience.1')).toBeNull();
    expect(pathAfterRemoval('summary', 'experience.1')).toBe('summary');
    expect(pathAfterRemoval('languages.3.name', 'languages.2')).toBe('languages.2.name');
  });
});

describe('dates on the page', () => {
  it('changes only what was picked', () => {
    const next = writeEntryDates(cv, 'experience.0', { start: '2019-04' });
    expect(next.experience[0]).toEqual({ ...cv.experience[0], startDate: '2019-04' });
    expect(next.experience[1]).toBe(cv.experience[1]);
    expect(writeEntryDates(cv, 'experience.99', { start: '2019' })).toBe(cv);
  });

  it('uses one date for certificates and custom items', () => {
    const withCustom = {
      ...cv,
      certifications: [{ id: 'c', name: 'A', issuer: '', date: '2020-01' }],
      custom: [{ id: 'x', title: 'Talks', items: [{ heading: 'One' }] }],
    } as CVData;
    expect(readEntryDates(withCustom, 'certifications.0')).toEqual({ start: '2020-01' });
    const next = writeEntryDates(withCustom, 'custom.0.items.0', { start: '2021' });
    expect(readEntryDates(next, 'custom.0.items.0')).toEqual({ start: '2021' });
    expect(datedEntryOf('custom.0.items.0.heading')).toBe('custom.0.items.0');
    expect(datedEntryOf('summary')).toBeNull();
  });

  it('reads saved dates and leaves free text alone', () => {
    expect(splitDate('2020-3')).toEqual({ year: '2020', month: '03' });
    expect(splitDate('2020-03-15')).toEqual({ year: '2020', month: '03' });
    expect(splitDate('2020')).toEqual({ year: '2020', month: '' });
    expect(splitDate('Spring 2020')).toBeNull();
    expect(joinDate('05', '2021')).toBe('2021-05');
    expect(joinDate('05', '')).toBe('');
  });
});

describe('tools for what is selected', () => {
  it('fits the list the text is in', () => {
    const bullet = toolsFor(cv, { kind: 'text', tab: 'experience', path: 'experience.0.bullets.0' }, 'classic');
    expect(bullet).toMatchObject({
      label: 'Bullet point',
      list: { owner: 'experience.0', numbered: false, filled: true },
      add: { label: 'Job' },
      remove: { label: 'Delete', path: 'experience.0.bullets.0' },
      canStyle: true,
      canRewrite: true,
    });
    const role = toolsFor(cv, { kind: 'text', tab: 'experience', path: 'experience.0.role' }, 'classic');
    expect(role).toMatchObject({ remove: { label: 'Delete job' }, canRewrite: false });
    const name = toolsFor(cv, { kind: 'text', tab: 'header', path: 'personal.fullName' }, 'classic');
    expect(name.remove ?? name.add ?? name.list).toBeUndefined();
  });

  it('offers dates when an entry has none', () => {
    const added = addEntry(cv, 'experience', 0);
    const sel = { kind: 'text', tab: 'experience', path: 'experience.1.role' } as const;
    expect(toolsFor(added.cv, sel, 'classic').addDates).toBe('experience.1');
    expect(toolsFor(cv, sel, 'classic').addDates).toBeUndefined();
  });

  it('offers what an entry lacks, and only what the template shows', () => {
    const bare = { ...cv, education: [{ ...cv.education[0], thesis: undefined }] };
    const keys = (id: TemplateId, path: string) =>
      toolsFor(bare, { kind: 'text', tab: 'education', path }, id).details?.items.map((d) => d.key) ?? [];
    expect(keys('academic', 'education.0.degree')).toContain('thesis');
    expect(keys('classic', 'education.0.degree')).not.toContain('thesis');
    const link = { kind: 'text', tab: 'projects', path: 'labels.link-x', link: 'projects.0.links.0' } as const;
    expect(toolsFor(cv, link, 'classic')).toMatchObject({ canStyle: true, canLink: false, remove: { path: 'projects.0' } });
  });
});
