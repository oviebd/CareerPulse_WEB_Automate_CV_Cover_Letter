'use client';

import Link from 'next/link';
import { PageTitle, Ring } from '@/components/app/parts';
import { useDeleteWithUndo } from '@/hooks/useDeleteWithUndo';
import { useInterviewDashboard, useInterviewProfile, usePrepQuestions } from '@/hooks/useInterview';
import { interviewDay, stageOf } from '@/lib/home';
import { isTopicPrepProfile } from '@/lib/interview/topic-config';
import type { InterviewProfile } from '@/types/interview';
import '@/components/interview/interview.css';

const nameOf = (p: InterviewProfile) =>
  (isTopicPrepProfile(p) ? p.job_title : p.company_name?.trim() || p.job_title) || 'Interview';

const urlOf = (p: InterviewProfile) => `/api/interview/profiles/${p.id}`;

/** The dark panel: the next topic to practise for the most pressing interview. */
function UpNext({ profile }: { profile: InterviewProfile }) {
  const { data } = useInterviewProfile(profile.id);
  const { data: prep } = usePrepQuestions(profile.id);
  if (!data) return <div className="cp-wait mt-12 h-80" />;

  const topic = data.topics.find((t) => t.status !== 'done') as { id: string; name: string } | undefined;
  const questions = prep?.questions.filter((q) => q.topic_id === topic?.id).length ?? 0;
  const day = interviewDay(profile, new Date());
  const when = day ? `${nameOf(profile)}, ${day}` : nameOf(profile);
  return (
    <section className="cp-panel prep-next cp-rise" data-tone="dark" style={{ animationDelay: '.1s' }}>
      <div>
        <p className="cp-soft mb-3">{when}</p>
        <h2>
          {topic ? `Up next: ${topic.name}.` : 'You’ve covered every topic.'}
          <span>
            {topic
              ? questions > 0
                ? `${questions} ${questions === 1 ? 'question' : 'questions'} to practise.`
                : 'Let’s get your first questions.'
              : 'Try a mock interview.'}
          </span>
        </h2>
        <Link
          href={topic ? `/interview/${profile.id}?tab=questions&topic=${topic.id}` : `/interview/${profile.id}?tab=test`}
          className="cp-btn mt-7"
          data-kind="white"
        >
          {topic ? 'Start' : 'Test yourself'}
        </Link>
      </div>
      <Ring
        value={data.readiness.overall}
        size={190}
        color="#8fb2fa"
        track="#33373f"
        label={`${data.readiness.overall}% ready`}
      />
    </section>
  );
}

function PrepCard({ profile, lit, onDelete }: { profile: InterviewProfile; lit: boolean; onDelete: () => void }) {
  const name = nameOf(profile);
  const topic = isTopicPrepProfile(profile);
  const day = interviewDay(profile, new Date());
  const ready = profile.status === 'ready';
  const score = profile.readiness_score ?? 0;
  const state = {
    ready: day ? `Interview ${day}` : score > 0 ? `${score}% ready` : 'New',
    analyzing: 'Finding your topics…',
    needs_clarification: 'A few questions for you',
    failed: 'Something went wrong',
    idle: 'Not started',
  }[profile.status];
  return (
    <article className="prep-card" data-lit={lit || undefined}>
      <div className="pr-10">
        <h3>{name}</h3>
        <p className="cp-soft mt-1.5">{topic ? 'A topic, not a job' : profile.job_title}</p>
      </div>
      <div>
        {ready ? (
          <span className="cp-bar mb-3" aria-hidden>
            <span style={{ width: `${score}%` }} />
          </span>
        ) : null}
        <div className="prep-card-foot">
          <span className="cp-soft">{state}</span>
          <Link href={`/interview/${profile.id}`} className="cp-btn" data-size="small" aria-label={`Open ${name}`}>
            {ready ? 'Continue' : profile.status === 'failed' ? 'Try again' : 'Open'}
          </Link>
        </div>
      </div>
      <button type="button" className="cp-round" aria-label={`Delete ${name}`} onClick={onDelete}>
        <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden>
          <path d="m3.5 3.5 9 9M12.5 3.5l-9 9" />
        </svg>
      </button>
    </article>
  );
}

export default function InterviewPage() {
  const { data, isLoading, isError, refetch } = useInterviewDashboard();
  const { remove, isLeaving } = useDeleteWithUndo(['interview-profiles']);

  const profiles = (data?.profiles ?? []).filter((p) => !isLeaving(urlOf(p)));
  const dated = (p: InterviewProfile) => (interviewDay(p, new Date()) ? new Date(p.interview_date!).getTime() : Infinity);
  const next = profiles.filter((p) => p.status === 'ready').sort((a, b) => dated(a) - dated(b) || 0)[0];
  const waiting = (data?.eligible_jobs ?? []).filter((j) => ['applied', 'interview'].includes(stageOf(j.status))).slice(0, 4);

  return (
    <>
      <PageTitle soft="A little practice each day." size={next ? 'huge' : undefined}>
        Walk in ready.
      </PageTitle>
      {isLoading ? (
        <div className="cp-wait mt-12 h-80" role="status" aria-label="Loading" />
      ) : isError ? (
        <div className="cp-empty mt-12">
          <p className="cp-h2">We couldn’t load your practice.</p>
          <button type="button" className="cp-btn" data-kind="blue" onClick={() => void refetch()}>
            Try again
          </button>
        </div>
      ) : (
        <>
          {next ? <UpNext key={next.id} profile={next} /> : null}
          {profiles.length > 0 ? (
            <section className="mt-[72px]">
              <div className="mb-[26px] flex flex-wrap items-center justify-between gap-3.5">
                <h2 className="cp-h2">What you’re preparing for</h2>
                <Link href="/interview/new" className="cp-btn" data-kind="blue">
                  New practice
                </Link>
              </div>
              <div className="prep-cards">
                {profiles.map((p) => (
                  <PrepCard
                    key={p.id}
                    profile={p}
                    lit={p.id === next?.id}
                    onDelete={() => remove(urlOf(p), `${nameOf(p)} deleted.`)}
                  />
                ))}
              </div>
            </section>
          ) : (
            <div className="cp-empty mt-12">
              <p className="cp-h2">Practise the questions they’ll ask.</p>
              <p className="cp-soft max-w-[44ch]">
                Pick a job. We’ll suggest topics, questions and answers from your own CV.
              </p>
              <Link href="/interview/new" className="cp-btn" data-kind="blue">
                Start practising
              </Link>
            </div>
          )}
          {waiting.length > 0 ? (
            <section className="mt-[72px]">
              <h2 className="cp-h2 mb-[26px]">Get ready for these too</h2>
              <div className="cp-list">
                {waiting.map((job) => (
                  <Link key={job.id} href={`/interview/new?job=${job.id}`} className="cp-row">
                    <span className="cp-grow">
                      <b>{job.company_name || job.job_title}</b>
                      <span className="cp-small block">{job.job_title}</span>
                    </span>
                    <span className="cp-link">Practise</span>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}
        </>
      )}
    </>
  );
}
