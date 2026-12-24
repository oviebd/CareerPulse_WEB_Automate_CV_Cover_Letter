'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Chips, PageTitle, Seg, Waiting } from '@/components/app/parts';
import { useAllCVVersions } from '@/hooks/useCV';
import { useInterviewDashboard, useStartInterview, type StartInterviewBody } from '@/hooks/useInterview';
import { useRequirePremium } from '@/hooks/useRequirePremium';
import { MIN_JOB_LENGTH } from '@/lib/home';
import { plainInterviewError } from '@/lib/interview/plain-error';
import { isInterviewPremiumRequiredError } from '@/lib/interview/premium-gate-client';
import { normalizeTopicName, SUGGESTED_TOPIC_CHIPS, TOPIC_EXPERTISE_LEVELS } from '@/lib/interview/topic-config';
import '@/components/applications/applications.css';

const KINDS = [
  ['job', 'A job'],
  ['topic', 'A topic'],
] as const;

const PURPOSES = [
  ['interview', 'An interview'],
  ['learning', 'Learning'],
  ['work', 'My work'],
] as const;

const LEVELS = TOPIC_EXPERTISE_LEVELS.map((l) => [l.value, l.label] as const);
type Level = (typeof LEVELS)[number][0];

const TOPICS = SUGGESTED_TOPIC_CHIPS.map((t) => [t, t === 'Behavioral' ? 'Behavioural' : t] as const);

const OTHER = 'other';
const MOST_JOBS = 6;

export function NewPrep({ kind: firstKind, jobId }: { kind: 'job' | 'topic'; jobId?: string }) {
  const router = useRouter();
  const { requirePremium, openGoPremium } = useRequirePremium();
  const dashboard = useInterviewDashboard();
  const { data: cvs = [], isLoading: cvsLoading } = useAllCVVersions();
  const start = useStartInterview();

  const [kind, setKind] = useState(firstKind);
  const [pickedJob, setPickedJob] = useState<string | null>(jobId ?? null);
  const [pickedCv, setPickedCv] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [description, setDescription] = useState('');
  const [topic, setTopic] = useState('');
  const [level, setLevel] = useState<Level>('intermediate');
  const [goal, setGoal] = useState<Level>('expert');
  const [purpose, setPurpose] = useState<(typeof PURPOSES)[number][0]>('interview');
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

  const all = dashboard.data?.eligible_jobs ?? [];
  const open = all.filter((j) => !['rejected', 'ghosted', 'withdrawn', 'archived'].includes(j.status) || j.id === pickedJob);
  const jobs = [
    ...open.filter((j) => j.id === pickedJob),
    ...open.filter((j) => j.id !== pickedJob),
  ].slice(0, MOST_JOBS);
  const job = jobs.find((j) => j.id === pickedJob) ?? (pickedJob === OTHER ? undefined : jobs[0]);
  const jobChoice = job?.id ?? OTHER;
  const linkedCv = cvs.find((c) => c.id === job?.linked_cv_id)?.id;
  const cv = pickedCv ?? linkedCv ?? cvs[0]?.id;
  const needsDescription = !job || job.needs_job_context;
  const already = jobId ? dashboard.data?.profiles.find((p) => p.job_id === jobId) : undefined;

  function body(): StartInterviewBody | string {
    const extra = note.trim() || undefined;
    if (kind === 'topic') {
      const name = normalizeTopicName(topic);
      if (!name) return 'Type a topic, or pick one.';
      return { source: 'topic', topic: name, current_level: level, goal_level: goal, purpose, notes: extra };
    }
    if (!job && (!title.trim() || !company.trim())) return 'Add the job title and the company.';
    if (needsDescription && description.trim().length < MIN_JOB_LENGTH) {
      return description.trim() ? 'That’s a little short. Paste the full job description.' : 'Paste the job description first.';
    }
    if (!cv) return 'Add a CV in Documents first, then come back.';
    if (job) {
      return {
        job_id: job.id,
        cv_id: cv,
        job_description: needsDescription ? description.trim() : undefined,
        extra_context: extra,
      };
    }
    return {
      job_title: title.trim(),
      company_name: company.trim(),
      job_description: description.trim(),
      cv_id: cv,
      extra_context: extra,
    };
  }

  async function submit() {
    const wish = body();
    if (typeof wish === 'string') {
      setProblem(wish);
      return;
    }
    setProblem(null);
    try {
      const { profile } = await start.mutateAsync(wish);
      setLeaving(true);
      router.push(`/interview/${profile.id}`);
    } catch (e) {
      if (isInterviewPremiumRequiredError(e)) openGoPremium('interview');
      else setProblem(plainInterviewError(e, 'We couldn’t start your practice. Please try again.'));
    }
  }

  if (start.isPending || leaving) {
    return (
      <div className="cp-narrow">
        <Waiting title={kind === 'job' ? 'Finding likely topics…' : 'Setting up your topic…'}>
          This can take up to a minute. Keep this page open.
        </Waiting>
      </div>
    );
  }

  const heading = (
    <PageTitle className="!justify-center text-center" soft="We’ll write the practice.">
      What’s the interview?
    </PageTitle>
  );

  if (dashboard.isLoading || cvsLoading) {
    return (
      <div className="cp-narrow">
        {heading}
        <div className="cp-wait mt-10 h-96" />
      </div>
    );
  }

  if (already) {
    return (
      <div className="cp-narrow">
        {heading}
        <div className="cp-empty mt-10">
          <p className="cp-h2">You’ve already started this one.</p>
          <p className="cp-soft">Your topics and questions for {already.company_name || 'this job'} are saved.</p>
          <Link href={`/interview/${already.id}`} className="cp-btn" data-kind="blue">
            Keep practising
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="cp-narrow">
      {heading}
      <form
        className="app-form cp-rise"
        style={{ animationDelay: '.1s' }}
        onSubmit={(e) => {
          e.preventDefault();
          requirePremium('interview', () => void submit());
        }}
      >
        <Seg
          label="Kind of practice"
          options={KINDS}
          value={kind}
          onChange={(next) => {
            setKind(next);
            setProblem(null);
          }}
        />

        {kind === 'job' && cvs.length === 0 ? (
          <div className="cp-empty">
            <p className="cp-h2">First, add your CV.</p>
            <p className="cp-soft">We use it to suggest answers from your own experience.</p>
            <Link href="/cv/upload" className="cp-btn" data-kind="blue">
              Upload a CV
            </Link>
          </div>
        ) : (
          <>
            {kind === 'job' ? (
              <>
                {jobs.length > 0 ? (
                  <div>
                    <span className="cp-label">Which job?</span>
                    <Chips
                      label="Job"
                      options={[
                        ...jobs.map((j) => [j.id, j.company_name || j.job_title] as const),
                        [OTHER, 'Another job'] as const,
                      ]}
                      value={jobChoice}
                      onChange={(id) => {
                        setPickedJob(id);
                        setProblem(null);
                      }}
                    />
                    {job ? <p className="cp-small ml-1 mt-2.5">{job.job_title}</p> : null}
                  </div>
                ) : null}
                {job ? null : (
                  <div className="app-fields">
                    <label>
                      <span className="cp-label">Job title</span>
                      <input className="cp-field" value={title} onChange={(e) => setTitle(e.target.value)} />
                    </label>
                    <label>
                      <span className="cp-label">Company</span>
                      <input className="cp-field" value={company} onChange={(e) => setCompany(e.target.value)} />
                    </label>
                  </div>
                )}
                {needsDescription ? (
                  <label>
                    <span className="cp-label">Job description</span>
                    <textarea
                      className="cp-field"
                      rows={6}
                      value={description}
                      placeholder="Paste the whole job advert here."
                      onChange={(e) => {
                        setDescription(e.target.value);
                        setProblem(null);
                      }}
                    />
                  </label>
                ) : null}
                {cvs.length > 1 ? (
                  <label>
                    <span className="cp-label">Which CV did you send?</span>
                    <select className="cp-field" value={cv ?? ''} onChange={(e) => setPickedCv(e.target.value)}>
                      {cvs.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
              </>
            ) : (
              <>
                <div>
                  <label>
                    <span className="cp-label">Topic</span>
                    <input
                      className="cp-field mb-3"
                      value={topic}
                      placeholder="Type a topic, or pick one"
                      onChange={(e) => {
                        setTopic(e.target.value);
                        setProblem(null);
                      }}
                    />
                  </label>
                  <Chips
                    label="Suggested topics"
                    options={TOPICS}
                    value={TOPICS.find(([id, name]) => [id, name].some((t) => t === topic))?.[0] ?? null}
                    onChange={(id) => {
                      setTopic(TOPICS.find(([t]) => t === id)![1]);
                      setProblem(null);
                    }}
                  />
                </div>
                <div>
                  <span className="cp-label">How well do you know it?</span>
                  <Seg label="How well you know it" options={LEVELS} value={level} onChange={setLevel} />
                </div>
                <details className="app-more">
                  <summary>Set a goal</summary>
                  <div className="app-form !mt-4">
                    <div>
                      <span className="cp-label">Where do you want to get to?</span>
                      <Seg label="Goal" options={LEVELS} value={goal} onChange={setGoal} />
                    </div>
                    <div>
                      <span className="cp-label">What’s it for?</span>
                      <Seg label="What it’s for" options={PURPOSES} value={purpose} onChange={setPurpose} />
                    </div>
                  </div>
                </details>
              </>
            )}
            <label>
              <span className="cp-label">
                Anything else we should know? <span>Optional</span>
              </span>
              <input
                className="cp-field"
                value={note}
                maxLength={kind === 'topic' ? 200 : 2000}
                placeholder="For example, it’s a panel of three"
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            {problem ? (
              <p role="alert" className="cp-problem">
                {problem}
              </p>
            ) : null}
            <div className="app-actions">
              <button type="submit" className="cp-btn" data-kind="blue" data-size="big">
                Get my practice
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
