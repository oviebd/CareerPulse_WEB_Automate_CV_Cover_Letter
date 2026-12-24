'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { PageTitle, Seg, Waiting } from '@/components/app/parts';
import { InsightPanel } from '@/components/cv/optimise/InsightPanel';
import { useCoreCVVersions } from '@/hooks/useCV';
import { CreateApplicationError, useCreateApplication } from '@/hooks/useCreateApplication';
import { invalidateCreditQueries } from '@/hooks/useCredits';
import { MIN_JOB_LENGTH } from '@/lib/home';
import type { GenerationType, JobAnalysisResult } from '@/types';
import './applications.css';

const WHAT = [
  ['both', 'CV and letter'],
  ['cv', 'Just the CV'],
  ['coverLetter', 'Just the letter'],
] as const;

const WRITING: Record<GenerationType, string> = {
  both: 'Writing your CV and cover letter…',
  cv: 'Writing your CV…',
  coverLetter: 'Writing your cover letter…',
};

/** One page: paste a job, pick a CV, get documents written for it. */
export function AddJobWizard() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: cvs = [], isLoading, isError, refetch } = useCoreCVVersions();
  const { create, phase } = useCreateApplication();

  const [job, setJob] = useState('');
  const [pickedCv, setPickedCv] = useState<string | null>(null);
  const [what, setWhat] = useState<GenerationType>('both');
  const [company, setCompany] = useState('');
  const [title, setTitle] = useState('');
  const [link, setLink] = useState('');
  const [checking, setChecking] = useState(false);
  const [match, setMatch] = useState<JobAnalysisResult | null>(null);
  const [problem, setProblem] = useState<{ text: string; credits?: boolean } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const jobRef = useRef<HTMLTextAreaElement>(null);
  const cvId = pickedCv ?? cvs[0]?.id;

  // Leaving now would lose what is being written.
  useEffect(() => {
    if (!phase) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [phase]);

  /** The job text, or null after saying what is missing. */
  function readJob(): string | null {
    const text = job.trim();
    if (text.length >= MIN_JOB_LENGTH) {
      setProblem(null);
      return text;
    }
    setProblem({
      text: text
        ? 'That’s a little short. Paste the full job description so we can match it.'
        : 'Paste the job description first, then we can start.',
    });
    jobRef.current?.focus();
    return null;
  }

  async function check() {
    const text = readJob();
    if (!text || !cvId) return;
    setChecking(true);
    try {
      const res = await fetch('/api/jobs/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobDescription: text, jobUrl: link.trim() || undefined, cvId }),
      });
      const data = (await res.json().catch(() => ({}))) as JobAnalysisResult & { error?: string };
      if (!res.ok) {
        const credits = data.error === 'INSUFFICIENT_CREDITS';
        setProblem({
          text: credits ? 'You don’t have enough credits for this.' : 'We couldn’t check the match. Please try again.',
          credits,
        });
        return;
      }
      setMatch(data);
      void invalidateCreditQueries(queryClient);
    } catch {
      setProblem({ text: 'We couldn’t check the match. Please try again.' });
    } finally {
      setChecking(false);
    }
  }

  async function start() {
    const text = readJob();
    if (!text || !cvId) return;
    try {
      await create({
        coreCvId: cvId,
        jobDescription: text,
        generationType: what,
        jobTitle: title,
        companyName: company,
        jobUrl: link,
        analysis: match,
        track: true,
      });
      setLeaving(true);
      router.push('/cv/optimise/result');
    } catch (e) {
      setProblem(
        e instanceof CreateApplicationError
          ? { text: e.message, credits: e.reason === 'credits' }
          : { text: 'Something went wrong. Please try again.' }
      );
    }
  }

  const heading = (
    <PageTitle className="!justify-center text-center" soft="We’ll write the rest.">
      Paste the job.
    </PageTitle>
  );

  if (phase || leaving) {
    return (
      <div className="cp-narrow">
        <Waiting title={leaving ? 'Opening your documents…' : phase === 'saving' ? 'Saving them for you…' : WRITING[what]}>
          Keep this page open until it’s done.
        </Waiting>
      </div>
    );
  }

  if (isError || (!isLoading && cvs.length === 0)) {
    return (
      <div className="cp-narrow">
        {heading}
        <div className="cp-empty mt-11">
          <p className="cp-h2">{isError ? 'We couldn’t load your CVs.' : 'First, add your CV.'}</p>
          <p className="cp-soft">
            {isError ? 'Check your connection, then try again.' : 'Then paste any job, and we’ll write an application to match.'}
          </p>
          {isError ? (
            <button type="button" className="cp-btn" data-kind="blue" onClick={() => void refetch()}>
              Try again
            </button>
          ) : (
            <Link href="/cv/upload" className="cp-btn" data-kind="blue">
              Upload a CV
            </Link>
          )}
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
          void start();
        }}
      >
        <label>
          <span className="cp-label">Job description</span>
          <textarea
            ref={jobRef}
            className="cp-field"
            rows={8}
            value={job}
            placeholder="Paste the whole job advert here."
            aria-invalid={problem ? true : undefined}
            aria-describedby={problem ? 'new-application-problem' : undefined}
            onChange={(e) => {
              setJob(e.target.value);
              setMatch(null);
              setProblem(null);
            }}
          />
        </label>
        <div>
          <span className="cp-label">What should we write?</span>
          <Seg label="What should we write?" options={WHAT} value={what} onChange={setWhat} />
        </div>
        <label>
          <span className="cp-label">Based on</span>
          <select
            className="cp-field"
            value={cvId ?? ''}
            disabled={isLoading}
            onChange={(e) => {
              setPickedCv(e.target.value);
              setMatch(null);
            }}
          >
            {isLoading ? <option value="">Loading…</option> : null}
            {cvs.map((cv) => (
              <option key={cv.id} value={cv.id}>
                {cv.name}
              </option>
            ))}
          </select>
        </label>
        <details className="app-more">
          <summary>Add the company, job title or link</summary>
          <div className="app-fields">
            <label>
              <span className="cp-label">Company</span>
              <input className="cp-field" value={company} onChange={(e) => setCompany(e.target.value)} />
            </label>
            <label>
              <span className="cp-label">Job title</span>
              <input className="cp-field" value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label>
              <span className="cp-label">Link to the advert</span>
              <input className="cp-field" inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} />
            </label>
          </div>
        </details>

        {match ? <InsightPanel analysis={match} /> : null}

        {problem ? (
          <p id="new-application-problem" role="alert" className="cp-problem">
            {problem.text}{' '}
            {problem.credits ? (
              <Link href="/settings/credits" className="font-semibold underline">
                Get more credits
              </Link>
            ) : null}
          </p>
        ) : null}

        <div className="app-actions">
          <button type="submit" className="cp-btn" data-kind="blue" data-size="big" disabled={isLoading || checking}>
            Write my application
          </button>
          {match ? null : (
            <button
              type="button"
              className="cp-btn"
              data-kind="plain"
              data-size="big"
              disabled={isLoading || checking}
              onClick={() => void check()}
            >
              {checking ? 'Checking…' : 'Check the match first'}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
