'use client';

import Link from 'next/link';
import { useInterviewDashboard } from '@/hooks/useInterview';
import { nextStep, stageOf } from '@/lib/home';
import type { Job, JobStatus } from '@/types/database';

/** The finer steps inside a stage. */
const STEPS: Partial<Record<string, readonly (readonly [JobStatus, string])[]>> = {
  interview: [
    ['interviewing', 'Interview'],
    ['technical_test', 'Test or task'],
  ],
  offer: [
    ['offer_received', 'Offer received'],
    ['negotiating', 'Talking terms'],
  ],
  closed: [
    ['rejected', 'Not selected'],
    ['ghosted', 'No reply'],
    ['withdrawn', 'I withdrew'],
    ['archived', 'Just closed'],
  ],
};

/** The dark panel: where things stand, and the one thing to do now. */
export function NextStep({ job, onStatus }: { job: Job; onStatus: (status: JobStatus) => void }) {
  const { data: prep } = useInterviewDashboard();

  const stage = stageOf(job.status);
  const now = new Date();
  const profile = prep?.profiles.find((p) => p.job_id === job.id);
  const cv = job.cvs?.[0];
  const documents = (job.cvs?.length ?? 0) + (job.cover_letters?.length ?? 0) > 0;

  const practise = profile ? (
    <Link href={`/interview/${profile.id}`} className="cp-btn" data-kind="white">
      Keep practising
    </Link>
  ) : (
    <Link href={`/interview/new?job=${job.id}`} className="cp-btn" data-kind="white">
      Practise for the interview
    </Link>
  );

  const [head, rest, action] = {
    saved: [
      documents ? 'Ready to apply?' : 'Start with your CV.',
      documents ? 'Check your documents, then send them.' : 'We can write one for this job.',
      <>
        <button type="button" className="cp-btn" data-kind="white" onClick={() => onStatus('applied')}>
          I’ve applied
        </button>
        {cv ? (
          <Link href={`/cv/edit/${cv.id}?tailored=true`} className="cp-btn" data-kind="plain">
            Open your CV
          </Link>
        ) : documents ? null : (
          <Link href="/applications/new" className="cp-btn" data-kind="plain">
            Write my CV
          </Link>
        )}
      </>,
    ],
    applied: [`${nextStep(job, now)}.`, 'While you wait, get ready for questions.', practise],
    interview: [
      job.interview_at ? `${nextStep(job, now)}.` : 'You’re through to interview.',
      'A little practice goes a long way.',
      practise,
    ],
    offer: [
      'You have an offer.',
      'Compare it with your notes.',
      <Link key="all" href="/dashboard#home-apps-title" className="cp-btn" data-kind="white">
        See all applications
      </Link>,
    ],
    closed: [
      'This one is closed.',
      'On to the next.',
      <Link key="next" href="/applications/new" className="cp-btn" data-kind="white">
        Start another application
      </Link>,
    ],
  }[stage];

  return (
    <section className="cp-panel app-next" data-tone="dark" aria-label="What to do now">
      <h2>
        {head}
        <span>{rest}</span>
      </h2>
      <div className="app-actions">{action}</div>
      {STEPS[stage] ? (
        <div className="cp-chips" role="group" aria-label="More exactly">
          {STEPS[stage].map(([status, label]) => (
            <button
              key={status}
              type="button"
              className="cp-chip"
              aria-pressed={job.status === status || (status === 'offer_received' && job.status === 'offered')}
              onClick={() => job.status !== status && onStatus(status)}
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}
