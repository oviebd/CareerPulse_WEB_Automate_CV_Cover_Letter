import type { Job, JobStatus } from '@/types/database';
import type { InterviewProfile } from '@/types/interview';
import { jobStatusToColumn, type KanbanColumn } from '@/lib/job-status-ui';

/** The five stages on Home. The page of an application offers the finer steps too. */
export const STAGES = [
  { id: 'saved', label: 'Saved', columns: ['wishlist'], status: 'apply_later' },
  { id: 'applied', label: 'Applied', columns: ['applied'], status: 'applied' },
  { id: 'interview', label: 'Interview', columns: ['interview', 'assessment'], status: 'interviewing' },
  { id: 'offer', label: 'Offer', columns: ['offer'], status: 'offer_received' },
  { id: 'closed', label: 'Closed', columns: ['rejected', 'archived'], status: 'archived' },
] as const satisfies readonly {
  id: string;
  label: string;
  columns: readonly KanbanColumn[];
  /** Given to a job that is moved here. */
  status: JobStatus;
}[];

export type StageId = (typeof STAGES)[number]['id'];

export function stageOf(status: JobStatus): StageId {
  const column = jobStatusToColumn(status);
  return STAGES.find((s) => (s.columns as readonly (KanbanColumn | null)[]).includes(column))?.id ?? 'saved';
}

const DAY = 86_400_000;

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** Whole days from `now` to `date`; negative in the past. */
function daysUntil(date: Date, now: Date): number {
  return Math.round((startOfDay(date) - startOfDay(now)) / DAY);
}

/** A date without a time is that day wherever someone is, not midnight in London. */
function parseDay(iso: string): Date {
  const day = /^(\d{4})-(\d\d)-(\d\d)(T00:00:00(\.000)?Z)?$/.exec(iso);
  return day ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])) : new Date(iso);
}

/** "today", "tomorrow", "Thursday" within a week, otherwise "12 March". */
export function dayName(date: Date, now: Date): string {
  const days = daysUntil(date, now);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days > 1 && days < 7) return date.toLocaleDateString('en-GB', { weekday: 'long' });
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
}

function ago(date: Date, now: Date): string {
  const days = -daysUntil(date, now);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 14) return `${days} days ago`;
  return `on ${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`;
}

const CLOSED: Partial<Record<JobStatus, string>> = {
  rejected: 'Not selected',
  withdrawn: 'You withdrew',
  ghosted: 'No reply',
  archived: 'Archived',
};

/** One line on where an application stands. Only says what the job really holds. */
export function nextStep(job: Job, now: Date): string {
  const stage = stageOf(job.status);
  if (stage === 'closed') return CLOSED[job.status] ?? 'Closed';
  if (stage === 'interview' && job.interview_at) {
    const at = parseDay(job.interview_at);
    if (daysUntil(at, now) >= 0) return `Interview ${dayName(at, now)}`;
  }
  if (stage === 'saved' && job.deadline) {
    const at = parseDay(job.deadline);
    if (daysUntil(at, now) >= 0) return `Closes ${dayName(at, now)}`;
  }
  if (job.status === 'technical_test') return 'Assessment';
  if (job.status === 'negotiating') return 'Negotiating';
  if (stage === 'applied' && job.applied_at) return `Applied ${ago(new Date(job.applied_at), now)}`;
  return `Added ${ago(new Date(job.created_at), now)}`;
}

export function documentsLine(job: Job): string {
  const cv = Boolean(job.cvs?.length);
  const letter = Boolean(job.cover_letters?.length);
  if (cv && letter) return 'CV and letter';
  if (cv) return 'CV';
  if (letter) return 'Letter';
  return 'No documents';
}

/** The day of an interview that is still to come, such as "Thursday". */
export function interviewDay(profile: InterviewProfile, now: Date): string | null {
  if (!profile.interview_date) return null;
  const at = parseDay(profile.interview_date);
  return Number.isNaN(at.getTime()) || daysUntil(at, now) < 0 ? null : dayName(at, now);
}

export interface UpcomingInterview {
  /** Null when the job has no company name worth showing. */
  company: string | null;
  when: string | null;
  href: string;
}

/** The interview to get ready for: the next one with a date, otherwise a job at the interview stage. */
export function upcomingInterview(
  jobs: Job[],
  profiles: InterviewProfile[],
  now: Date
): UpcomingInterview | null {
  const dated = profiles
    .filter((p) => p.prep_source !== 'topic' && p.interview_date)
    .map((profile) => ({ profile, at: parseDay(profile.interview_date!) }))
    .filter(({ at }) => !Number.isNaN(at.getTime()) && daysUntil(at, now) >= 0)
    .sort((a, b) => a.at.getTime() - b.at.getTime())[0];
  if (dated) {
    return {
      company: dated.profile.company_name?.trim() || null,
      when: dayName(dated.at, now),
      href: `/interview/${dated.profile.id}`,
    };
  }
  const job = jobs.find((j) => stageOf(j.status) === 'interview');
  if (!job) return null;
  const profile = profiles.find((p) => p.job_id === job.id);
  return {
    company: job.company_name.trim() || null,
    when: null,
    href: profile ? `/interview/${profile.id}` : `/interview/new?job=${job.id}`,
  };
}

const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];

export function fixesHeadline(count: number): string {
  if (count === 0) return 'Your CV is in great shape.';
  return `${NUMBERS[count] ?? count} quick ${count === 1 ? 'fix' : 'fixes'} to a stronger CV.`;
}

/** Shorter texts can't be a whole job description; the server asks for the same. */
export const MIN_JOB_LENGTH = 100;
