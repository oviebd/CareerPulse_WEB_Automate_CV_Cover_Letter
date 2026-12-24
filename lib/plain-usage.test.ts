import { describe, expect, it } from 'vitest';
import { longDate, plainCredits, usageName } from './plain-usage';

describe('usageName', () => {
  it('names what was done', () => {
    expect(usageName('ai_suggestions:cv_rewrite')).toBe('Writing help');
    expect(usageName('cover_letter:generate')).toBe('Cover letter');
    expect(usageName('job_specific_cv')).toBe('CV for a job');
    expect(usageName('job_analysis')).toBe('Reading a job description');
    expect(usageName('interview_prep')).toBe('Interview prep');
    expect(usageName('something_new')).toBe('AI help');
    expect(usageName(null)).toBe('AI help');
  });
});

describe('plainCredits', () => {
  it('drops needless decimals', () => {
    expect(plainCredits(24.3187)).toBe('24');
    expect(plainCredits(0.4123)).toBe('0.4');
    expect(plainCredits(1284)).toBe('1,284');
  });
});

describe('longDate', () => {
  it('is empty without a date', () => {
    expect(longDate(null)).toBe('');
    expect(longDate('nonsense')).toBe('');
    expect(longDate('2027-01-03T12:00:00Z')).toBe('3 January 2027');
  });
});
