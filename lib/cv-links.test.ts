import { describe, expect, it } from 'vitest';
import type { CVData } from '@/types';
import { getSampleCVData } from '@/lib/cv-sample-data';
import { choiceAt, setChoice } from '@/lib/cv-choices';
import { cvDataToFormSlices, formSlicesToCvData } from '@/lib/cv-form-slices';
import { hasOwnWording, labelText, parseLabels, resetWording, setLabel } from '@/lib/cv-labels';
import {
  addLink,
  readLink,
  removeLink,
  setLinkText,
  setLinkUrl,
  settleTypedLink,
  settleWording,
} from '@/lib/cv-links';
import { addDetail, missingDetails, splitPastedBullets, withHints } from '@/lib/cv-new-entry';
import { placeSection, resolvePageLayout } from '@/lib/cv-page-layout';
import { marksFor, setStyle, splitStyledText, styledSegments, withMarks, withStyledText } from '@/lib/cv-text-format';
import { universalToProfilePayload } from '@/lib/cv-universal-bridge';
import { migrateLegacyCVData } from '@/src/utils/cvDefaults';

function sample(): CVData {
  const cv = structuredClone(getSampleCVData('#2563EB')) as CVData;
  cv.personal.links = {
    portfolio: 'me.example.com',
    other: [
      { id: 'other-0001', label: 'Portfolio', url: 'me.example.com' },
      { id: 'other-0002', label: 'Notes', url: 'https://blog.example.com/' },
    ],
  };
  cv.projects[0].links = [
    { label: 'Code', url: 'https://github.com/me/a' },
    { label: 'Live', url: 'https://demo.example.com' },
  ];
  return cv;
}
const FIRST = 'projects.0.links.0';
const SECOND = 'projects.0.links.1';

describe('links on the page', () => {
  it('shows the short address until people type their own words', () => {
    const cv = sample();
    expect(readLink(cv, SECOND)).toMatchObject({ text: 'demo.example.com', ownText: false });
    const named = setLinkText(cv, SECOND, 'Demo');
    expect(readLink(named, SECOND)).toMatchObject({ text: 'Demo', url: 'https://demo.example.com' });
    expect(readLink(setLinkUrl(named, SECOND, 'https://x.org'), SECOND)).toMatchObject({ text: 'Demo', url: 'https://x.org' });
    expect(setLinkText(named, SECOND, ' ').labels).toBeUndefined();
    expect(readLink(cv, 'projects.0.links.9')).toBeNull();
    expect(readLink(cv, 'summary')).toBeNull();
  });

  it('takes a typed address as the address and typed words as words', () => {
    const cv = sample();
    const key = `link-projects-${cv.projects[0].id}-1`;
    const address = settleTypedLink(setLabel(cv, key, 'new.example.org/a'), SECOND);
    expect(readLink(address, SECOND)).toMatchObject({ url: 'new.example.org/a', ownText: false });
    expect(address.labels).toBeUndefined();
    const words = settleTypedLink(setLabel(cv, key, 'See it live'), SECOND);
    expect(readLink(words, SECOND)).toMatchObject({ text: 'See it live', url: 'https://demo.example.com' });
    expect(settleTypedLink(setLabel(cv, key, ''), SECOND).labels).toBeUndefined();
  });

  it('keeps a link that is saved in two places the same in both', () => {
    const next = setLinkUrl(sample(), 'personal.links.portfolio', 'you.example.com');
    expect(next.personal.links.portfolio).toBe('you.example.com');
    expect(next.personal.links.other?.map((l) => l.url)).toEqual(['you.example.com', 'https://blog.example.com/']);
    const gone = removeLink(sample(), 'personal.links.portfolio');
    expect(gone.personal.links.portfolio).toBeUndefined();
    expect(gone.personal.links.other?.map((l) => l.label)).toEqual(['Notes']);
  });

  it('moves the words of later links along when one is removed', () => {
    const next = removeLink(setLinkText(sample(), SECOND, 'Demo'), FIRST);
    expect(next.projects[0].links).toHaveLength(1);
    expect(readLink(next, FIRST)).toMatchObject({ text: 'Demo', url: 'https://demo.example.com' });
  });

  it('adds links to the header and to entries', () => {
    const github = addLink(sample(), 'personal', { url: 'github.com/me', text: '' });
    expect(github.at).toBe('personal.links.github');
    const other = addLink(sample(), 'personal', { url: 'me.example.com', text: 'My site' });
    expect(other.at).toBe('personal.links.other.2');
    expect(readLink(other.cv, other.at)?.text).toBe('My site');
    const cert = addLink(sample(), 'certifications.0', { url: 'x.org/c', text: '' });
    expect(readLink(cert.cv, cert.at)?.url).toBe('x.org/c');
  });
});

describe('the user’s own wording', () => {
  it('only keeps safe labels', () => {
    expect(parseLabels({ gpa: 'Grade:', 'a.b': 'x', n: 3 })).toEqual({ gpa: 'Grade:' });
    expect(parseLabels([])).toBeUndefined();
  });

  it('forgets wording that says the same as the template', () => {
    const cv = setLabel(sample(), 'gpa', 'GPA:');
    expect(settleWording(cv, 'labels.gpa', undefined, 'GPA:').labels).toBeUndefined();
    expect(settleWording(setLabel(cv, 'gpa', ''), 'labels.gpa', undefined, 'GPA:').labels).toEqual({ gpa: '' });
    expect(settleWording(setLabel(sample(), 'skills', ' '), 'labels.skills').labels).toBeUndefined();
  });

  it('can go back to the original without touching links', () => {
    const cv = setLinkText(setLabel(sample(), 'skills', 'Tools'), SECOND, 'Demo');
    expect(hasOwnWording(cv)).toBe(true);
    const next = resetWording(cv);
    expect(hasOwnWording(next)).toBe(false);
    expect(readLink(next, SECOND)?.text).toBe('Demo');
    expect(labelText(next, 'skills', 'Skills')).toBe('Skills');
  });
});

describe('font, size and colour', () => {
  it('drops anything that isn’t a plain value', () => {
    expect(setStyle(4, [], 0, 4, { font: 'Lora', size: 12.4, color: '#FF0000' })).toEqual([
      { from: 0, to: 4, font: 'Lora', size: 12.5, color: '#ff0000' },
    ]);
    expect(setStyle(4, [], 0, 4, { font: 'x;}', size: 900, color: 'red' })).toEqual([]);
  });

  it('reaches the renderers and survives a split', () => {
    const cv = withMarks(sample(), 'personal.fullName', 'Alex Morgan', [{ from: 2, to: 8, bold: true, size: 20, color: '#ff0000' }]);
    const encoded = withStyledText(cv).personal.fullName;
    const [first, last] = splitStyledText(encoded, 5);
    expect(styledSegments(first).map((s) => s.text)).toEqual(['Al', 'ex ']);
    expect(styledSegments(last)[0]).toEqual({ text: 'Mor', style: { bold: true, size: 20, color: '#ff0000' } });
  });
});

describe('saving', () => {
  function edited(): CVData {
    let cv = setLinkText(setLabel(sample(), 'experience', 'Work'), SECOND, 'Demo');
    cv = {
      ...cv,
      experience: cv.experience.map((e) => ({ ...e, numbered: true, remote: true, technologies: ['Go'] })),
      projects: cv.projects.map((p) => ({ ...p, role: 'Lead', bullets: ['One'], numbered: true })),
      certifications: cv.certifications.map((c) => ({ ...c, credentialId: 'X-1' })),
    };
    return withMarks(cv, 'labels.experience', 'Work', [{ from: 0, to: 4, color: '#ff0000' }]);
  }
  const check = (cv: CVData) => {
    expect(cv.labels).toMatchObject({ experience: 'Work' });
    expect(readLink(cv, SECOND)?.text).toBe('Demo');
    expect(cv.experience[0]).toMatchObject({ numbered: true, remote: true, technologies: ['Go'] });
    expect(cv.projects[0]).toMatchObject({ role: 'Lead', bullets: ['One'], numbered: true });
    expect(cv.certifications[0].credentialId).toBe('X-1');
    expect(marksFor(cv, 'labels.experience', 'Work')).toHaveLength(1);
  };

  it('keeps everything in the profile and in a job CV', () => {
    check(migrateLegacyCVData(JSON.parse(JSON.stringify(universalToProfilePayload(edited())))));
    check(migrateLegacyCVData(JSON.parse(JSON.stringify(edited()))));
  });

  it('keeps everything when the form is used afterwards', () => {
    const design = { preferred_template_id: 'classic', accent_color: '#2563EB', font_family: 'Inter' };
    check(formSlicesToCvData(edited(), cvDataToFormSlices(edited()), design));
  });
});

describe('lists, levels and layout', () => {
  it('takes pasted bullets apart', () => {
    const cv = sample();
    cv.experience[0].bullets = ['a', 'b\nc', 'd'];
    const split = splitPastedBullets(cv, 'experience.0.bullets', 2);
    expect(split.cv.experience[0].bullets).toEqual(['a', 'b', 'c', 'd']);
    expect(split.path).toBe('experience.0.bullets.2');
  });

  it('changes levels', () => {
    const cv = sample();
    expect(choiceAt(cv, 'languages.0.proficiency')?.options).toHaveLength(5);
    expect(setChoice(cv, 'languages.0.proficiency', 'basic').languages[0].proficiency).toBe('basic');
    expect(setChoice(cv, 'languages.0.proficiency', 'nonsense')).toBe(cv);
    expect(choiceAt(cv, 'languages.99.proficiency')).toBeNull();
  });

  it('shows a hint in a detail that was just added', () => {
    const cv = { ...sample(), experience: sample().experience.map((e) => ({ ...e, technologies: [] })) };
    const opts = { academic: false, birth: false };
    expect(missingDetails(cv, 'experience.0', opts).map((d) => d.key)).toContain('technologies.0');
    const added = addDetail(cv, 'experience.0', 'technologies.0');
    expect(withHints(added.cv, added.path).experience[0].technologies?.[0]).toContain('Technologies');
  });

  it('puts a section next to another one', () => {
    const cv = sample();
    const { main } = resolvePageLayout(cv, 'classic');
    const next = placeSection(cv, 'classic', main[0], main[2], true);
    expect(resolvePageLayout(next, 'classic').main.slice(0, 3)).toEqual([main[1], main[2], main[0]]);
    expect(placeSection(cv, 'classic', main[1], main[0], true)).toBe(cv);
    const two = resolvePageLayout(cv, 'modern');
    const crossed = placeSection(cv, 'modern', 'skills', two.main[0], false);
    expect(resolvePageLayout(crossed, 'modern').side).not.toContain('skills');
  });
});
