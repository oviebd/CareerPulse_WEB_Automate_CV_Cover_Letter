'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useCoreCVVersions } from '@/hooks/useCV';
import { CreateApplicationError, useCreateApplication } from '@/hooks/useCreateApplication';
import { MIN_JOB_LENGTH } from '@/lib/home';

function Spinner() {
  return (
    <svg className="home-spinner" width="44" height="44" viewBox="0 0 44 44" fill="none" aria-hidden>
      <circle cx="22" cy="22" r="19" stroke="var(--cp-control-2)" strokeWidth="4" />
      <path d="M22 3a19 19 0 0 1 19 19" stroke="var(--cp-blue)" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/** Paste a job description, get a CV and cover letter for it. */
export function JobComposer() {
  const { data: cvs = [], isLoading, isError, refetch } = useCoreCVVersions();
  const { create, phase } = useCreateApplication();
  const [job, setJob] = useState('');
  const [pickedCv, setPickedCv] = useState<string | null>(null);
  const [problem, setProblem] = useState<{ text: string; credits?: boolean } | null>(null);
  const [ready, setReady] = useState(false);
  const jobRef = useRef<HTMLTextAreaElement>(null);
  const cvId = pickedCv ?? cvs[0]?.id;

  // Leaving now would lose what is being written.
  useEffect(() => {
    if (!phase) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [phase]);

  async function start() {
    const text = job.trim();
    if (text.length < MIN_JOB_LENGTH || !cvId) {
      setProblem({
        text: text
          ? 'That’s a little short. Paste the full job description so we can match it.'
          : 'Paste the job description first, then we can start.',
      });
      jobRef.current?.focus();
      return;
    }
    setProblem(null);
    try {
      await create({ coreCvId: cvId, jobDescription: text, generationType: 'both', track: true });
      setReady(true);
      setJob('');
    } catch (e) {
      setProblem(
        e instanceof CreateApplicationError
          ? { text: e.message, credits: e.reason === 'credits' }
          : { text: 'Something went wrong. Please try again.' }
      );
    }
  }

  if (phase) {
    return (
      <div className="home-composer cp-rise" role="status">
        <div className="home-composer-state">
          <Spinner />
          <div>
            <p className="home-composer-title">
              {phase === 'writing' ? 'Writing your CV and cover letter…' : 'Saving them for you…'}
            </p>
            <p className="home-soft">Keep this page open until it’s done.</p>
          </div>
        </div>
      </div>
    );
  }

  if (ready) {
    return (
      <div className="home-composer cp-rise" role="status">
        <div className="home-composer-state" data-spread>
          <div>
            <p className="home-composer-title">Your application is ready.</p>
            <p className="home-soft">A CV and cover letter, waiting for your check.</p>
          </div>
          <div className="home-actions">
            <button type="button" className="cp-btn" data-kind="plain" onClick={() => setReady(false)}>
              Start another
            </button>
            <Link href="/cv/optimise/result" className="cp-btn" data-kind="blue">
              Review them
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="home-composer cp-rise" role="alert">
        <div className="home-composer-state" data-spread>
          <div>
            <p className="home-composer-title">We couldn’t load your CVs.</p>
            <p className="home-soft">Check your connection, then try again.</p>
          </div>
          <button type="button" className="cp-btn" data-kind="blue" onClick={() => void refetch()}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!isLoading && cvs.length === 0) {
    return (
      <div className="home-composer cp-rise">
        <div className="home-composer-state" data-spread>
          <div>
            <p className="home-composer-title">First, add your CV.</p>
            <p className="home-soft">Then paste any job, and we’ll write an application to match.</p>
          </div>
          <Link href="/cv/upload" className="cp-btn" data-kind="blue">
            Upload a CV
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      className="home-composer cp-rise"
      onSubmit={(e) => {
        e.preventDefault();
        void start();
      }}
    >
      <label htmlFor="home-job">Paste a job description</label>
      <textarea
        id="home-job"
        ref={jobRef}
        rows={job.length > 140 ? 6 : 2}
        value={job}
        placeholder="We’ll write a CV and cover letter to match it."
        aria-describedby={problem ? 'home-job-problem' : undefined}
        aria-invalid={problem ? true : undefined}
        onChange={(e) => {
          setJob(e.target.value);
          setProblem(null);
        }}
      />
      <div className="home-composer-foot">
        <label className="home-based-on">
          Based on
          <select value={cvId ?? ''} disabled={isLoading} onChange={(e) => setPickedCv(e.target.value)}>
            {isLoading ? <option value="">Loading…</option> : null}
            {cvs.map((cv) => (
              <option key={cv.id} value={cv.id}>
                {cv.name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="cp-btn" data-kind="blue" disabled={isLoading}>
          Create application
        </button>
      </div>
      {problem ? (
        <p id="home-job-problem" className="home-problem" role="alert">
          {problem.text}{' '}
          {problem.credits ? <Link href="/settings/credits">Get more credits</Link> : null}
        </p>
      ) : null}
    </form>
  );
}
