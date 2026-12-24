import { describe, expect, it } from 'vitest';
import type { Job, JobStatus } from '@/types/database';
import type { InterviewProfile } from '@/types/interview';
import { STAGES, documentsLine, fixesHeadline, nextStep, stageOf, upcomingInterview } from './home';

const NOW = new Date(2026, 2, 10, 15, 0); // a Tuesday
const at = (day: number, hour = 9) => new Date(2026, 2, day, hour).toISOString();

const job = (over: Partial<Job>): Job =>
  ({
    id: 'j1',
    company_name: 'Fernhill',
    job_title: 'Designer',
    status: 'applied',
    created_at: at(8),
    applied_at: null,
    interview_at: null,
    deadline: null,
    ...over,
  }) as Job;

describe('stages', () => {
  it('puts every status in a stage, and moving to a stage lands in that stage', () => {
    const all: [JobStatus, string][] = [
      ['apply_later', 'saved'],
      ['applied', 'applied'],
      ['interviewing', 'interview'],
      ['technical_test', 'interview'],
      ['negotiating', 'offer'],
      ['ghosted', 'closed'],
      ['archived', 'closed'],
    ];
    all.forEach(([status, stage]) => expect(stageOf(status)).toBe(stage));
    STAGES.forEach((s) => expect(stageOf(s.status)).toBe(s.id));
  });
});

describe('nextStep', () => {
  it('names the day of what comes next', () => {
    expect(nextStep(job({ status: 'interviewing', interview_at: at(12) }), NOW)).toBe('Interview Thursday');
    expect(nextStep(job({ status: 'interviewing', interview_at: at(11, 1) }), NOW)).toBe('Interview tomorrow');
    expect(nextStep(job({ status: 'apply_later', deadline: at(30) }), NOW)).toBe('Closes 30 March');
  });

  it('keeps a date without a time on its own day', () => {
    expect(nextStep(job({ status: 'interviewing', interview_at: '2026-03-12' }), NOW)).toBe('Interview Thursday');
  });

  it('leaves out dates that have passed', () => {
    expect(nextStep(job({ status: 'interviewing', interview_at: at(2) }), NOW)).toBe('Added 2 days ago');
  });

  it('only says when someone applied if that is known', () => {
    expect(nextStep(job({ applied_at: at(9, 23) }), NOW)).toBe('Applied yesterday');
    expect(nextStep(job({}), NOW)).toBe('Added 2 days ago');
  });

  it('says how it ended', () => {
    expect(nextStep(job({ status: 'rejected' }), NOW)).toBe('Not selected');
  });
});

describe('upcomingInterview', () => {
  const profile = (over: Partial<InterviewProfile>) =>
    ({ id: 'p1', prep_source: 'job', company_name: 'Halden', interview_date: null, ...over }) as InterviewProfile;

  it('takes the next dated one', () => {
    const found = upcomingInterview(
      [],
      [
        profile({ id: 'old', interview_date: at(1) }),
        profile({ id: 'later', interview_date: at(20) }),
        profile({ id: 'next', interview_date: at(10, 8) }),
      ],
      NOW
    );
    expect(found).toEqual({ company: 'Halden', when: 'today', href: '/interview/next' });
  });

  it('falls back to a job at the interview stage', () => {
    const jobs = [job({}), job({ id: 'j2', status: 'interviewing' })];
    expect(upcomingInterview(jobs, [], NOW)?.href).toBe('/interview/new?job=j2');
    expect(upcomingInterview(jobs, [profile({ job_id: 'j2' })], NOW)?.href).toBe('/interview/p1');
    expect(upcomingInterview([job({})], [], NOW)).toBeNull();
  });
});

it('writes the small lines', () => {
  expect(documentsLine(job({ cvs: [{ id: 'c', created_at: at(8) }], cover_letters: [] }))).toBe('CV');
  expect(fixesHeadline(1)).toBe('One quick fix to a stronger CV.');
  expect(fixesHeadline(3)).toBe('Three quick fixes to a stronger CV.');
  expect(fixesHeadline(0)).toBe('Your CV is in great shape.');
});
