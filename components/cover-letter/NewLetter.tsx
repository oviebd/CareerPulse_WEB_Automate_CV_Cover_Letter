'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Chips, PageTitle, Ring, Seg, Waiting } from '@/components/app/parts';
import { DocumentThumb } from '@/components/app/DocumentThumb';
import { CoverLetterUploadForm } from '@/components/cover-letter/CoverLetterUploadForm';
import { useToast } from '@/components/ui/toast';
import { useCoreCVVersions } from '@/hooks/useCV';
import { invalidateCreditQueries } from '@/hooks/useCredits';
import { useSubscription } from '@/hooks/useSubscription';
import { apiFetch } from '@/lib/api-fetch';
import { defaultCoreClDisplayName, defaultCoverLetterDisplayName } from '@/lib/cv-display-name';
import { MIN_JOB_LENGTH } from '@/lib/home';
import { canAccessFeature } from '@/lib/subscription';
import { useAuthStore } from '@/stores/useAuthStore';
import type { CoverLetter, CoverLetterLength, CoverLetterTone, CVProfile } from '@/types';
import '@/components/applications/applications.css';

export type LetterStart = 'job' | 'mine' | 'blank';

const STARTS = [
  ['job', 'From a job'],
  ['mine', 'Improve mine'],
  ['blank', 'Blank page'],
] as const;

export const TONES = [
  ['professional', 'Professional'],
  ['confident', 'Confident'],
  ['formal', 'Formal'],
  ['creative', 'Creative'],
  ['concise', 'Concise'],
] as const satisfies readonly (readonly [CoverLetterTone, string])[];

export const LENGTHS = [
  ['short', 'Short'],
  ['medium', 'Medium'],
  ['long', 'Long'],
] as const satisfies readonly (readonly [CoverLetterLength, string])[];

interface Fit {
  score: number;
  summary: string;
  missing: string[];
}

class Problem extends Error {
  constructor(
    message: string,
    readonly credits = false
  ) {
    super(message);
  }
}

async function ask<T>(url: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Problem('We couldn’t reach the server. Check your connection and try again.');
  }
  if (res.ok) return res.json() as Promise<T>;
  const { error } = (await res.json().catch(() => ({}))) as { error?: unknown };
  if (res.status === 402 || error === 'INSUFFICIENT_CREDITS') {
    throw new Problem('You don’t have enough credits for this.', true);
  }
  if (res.status === 429) throw new Problem('That was a lot at once. Wait a moment, then try again.');
  throw new Problem('That didn’t work. Please try again.');
}

export function NewLetter({ start }: { start: LetterStart }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { tier } = useSubscription();
  const preferredTemplate = useAuthStore((s) => s.profile?.preferred_cl_template_id);
  const { data: cvs = [], isLoading: cvsLoading } = useCoreCVVersions();

  const [from, setFrom] = useState<LetterStart>(start);
  const [job, setJob] = useState('');
  const [mine, setMine] = useState('');
  const [uploading, setUploading] = useState(false);
  const [pickedCv, setPickedCv] = useState<string | null>(null);
  const [company, setCompany] = useState('');
  const [title, setTitle] = useState('');
  const [manager, setManager] = useState('');
  const [tone, setTone] = useState<CoverLetterTone>('professional');
  const [length, setLength] = useState<CoverLetterLength>('medium');
  const [highlight, setHighlight] = useState('');
  const [phase, setPhase] = useState<'idle' | 'writing' | 'saving'>('idle');
  const [problem, setProblem] = useState<Problem | null>(null);
  const [letter, setLetter] = useState<CoverLetter | null>(null);
  const [fit, setFit] = useState<Fit | 'checking' | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const cvId = pickedCv ?? cvs[0]?.id;

  // Leaving now would lose what is being written.
  useEffect(() => {
    if (phase === 'idle') return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [phase]);

  function need(message: string) {
    setProblem(new Problem(message));
    textRef.current?.focus();
  }

  async function write() {
    const text = (from === 'job' ? job : mine).trim();
    if (from !== 'blank' && text.length < MIN_JOB_LENGTH) {
      need(
        from === 'job'
          ? text
            ? 'That’s a little short. Paste the full job description.'
            : 'Paste the job description first.'
          : text
            ? 'That’s a little short. Paste your whole letter.'
            : 'Paste your letter first.'
      );
      return;
    }
    setProblem(null);
    setFit(null);
    setPhase('writing');
    try {
      const cv = cvId
        ? await apiFetch<CVProfile>(`/api/cvs/${cvId}`).catch(() => null)
        : null;
      let content = '';
      let companyName = company.trim();
      let jobTitle = title.trim();
      if (from === 'job') {
        const out = await ask<{ coverLetter?: string; companyName?: string | null; jobTitle?: string | null }>(
          '/api/cv/optimise',
          {
            job_description: text,
            company_name: companyName || undefined,
            job_title: jobTitle || undefined,
            core_cv_id: cvId,
            generationType: 'coverLetter',
            tone,
            length,
            specific_emphasis: highlight.trim() || undefined,
          }
        );
        content = out.coverLetter?.trim() ?? '';
        companyName ||= out.companyName ?? '';
        jobTitle ||= out.jobTitle ?? '';
      } else if (from === 'mine') {
        const out = await ask<{ content?: string }>('/api/cover-letter/enhance', {
          content: text,
          targetRole: jobTitle || undefined,
          targetCompany: companyName || undefined,
          tone,
          length,
          specificEmphasis: highlight.trim() || undefined,
        });
        content = out.content?.trim() ?? '';
      }
      if (from !== 'blank') {
        void invalidateCreditQueries(queryClient);
        if (!content) throw new Problem('That didn’t work. Please try again.');
      }
      setPhase('saving');
      const made = await ask<CoverLetter>('/api/cover-letters', {
        name: (from === 'blank'
          ? defaultCoreClDisplayName(cv?.full_name)
          : defaultCoverLetterDisplayName({ applicantName: cv?.full_name, jobTitle, companyName })
        ).slice(0, 200),
        content,
        tone,
        length,
        template_id: preferredTemplate ?? 'cl-classic',
        specific_emphasis: highlight.trim() || null,
        company_name: companyName || null,
        job_title: jobTitle || null,
        hiring_manager_name: manager.trim() || null,
        applicant_name: cv?.full_name ?? null,
        applicant_role: cv?.professional_title ?? null,
        applicant_email: cv?.email ?? null,
        applicant_phone: cv?.phone ?? null,
        applicant_location: cv?.location ?? null,
        source_type: { job: 'job_description', mine: 'existing_cover_letter', blank: 'scratch' }[from],
      });
      void queryClient.invalidateQueries({ queryKey: ['cover-letters'] });
      if (from === 'blank') {
        router.push(`/cover-letters/${made.id}`);
        return;
      }
      setLetter(made);
      setPhase('idle');
    } catch (e) {
      setPhase('idle');
      setProblem(e instanceof Problem ? e : new Problem('Something went wrong. Please try again.'));
    }
  }

  async function checkFit() {
    if (!letter) return;
    setFit('checking');
    try {
      setFit(await ask<Fit>('/api/cover-letter/score-ats', { jobDescription: job, coverLetter: letter.content ?? '' }));
      void invalidateCreditQueries(queryClient);
    } catch (e) {
      setFit(null);
      toast(e instanceof Problem ? e.message : 'We couldn’t check it. Please try again.', 'error');
    }
  }

  const heading = (
    <PageTitle className="!justify-center text-center" soft="Tell us where to start.">
      Write a cover letter.
    </PageTitle>
  );

  if (phase !== 'idle') {
    return (
      <div className="cp-narrow">
        <Waiting title={phase === 'writing' && from !== 'blank' ? 'Writing your letter…' : 'Getting your letter ready…'}>
          Keep this page open until it’s done.
        </Waiting>
      </div>
    );
  }

  if (letter) {
    return (
      <div className="cp-narrow cp-rise flex flex-col items-center gap-7 text-center" role="status">
        <PageTitle className="!justify-center" soft="Read it, and make it yours.">
          Your letter is ready.
        </PageTitle>
        <Link href={`/cover-letters/${letter.id}`} className="block w-[min(300px,80%)]" aria-label="Open the letter">
          <DocumentThumb doc={{ letter }} />
        </Link>
        <div className="app-actions justify-center">
          <Link href={`/cover-letters/${letter.id}`} className="cp-btn" data-kind="blue">
            Read and edit
          </Link>
          {from === 'job' && canAccessFeature(tier, 'atsAccess') && !fit ? (
            <button type="button" className="cp-btn" onClick={() => void checkFit()}>
              Check how well it fits
            </button>
          ) : null}
          <button type="button" className="cp-btn" data-kind="plain" onClick={() => setLetter(null)}>
            Start again
          </button>
        </div>
        {fit === 'checking' ? <p className="cp-soft">Checking it against the job…</p> : null}
        {fit && fit !== 'checking' ? (
          <section className="cp-panel flex w-full flex-wrap items-center gap-6 text-left" aria-label="How well it fits">
            <Ring value={fit.score} />
            <div className="min-w-[220px] flex-1">
              <p>{fit.summary}</p>
              {fit.missing.length > 0 ? (
                <>
                  <h2 className="cp-h3 mb-2.5 mt-4">You could also mention</h2>
                  <div className="cp-chips">
                    {fit.missing.map((word) => (
                      <span key={word} className="cp-tag" style={{ background: 'var(--cp-card)' }}>
                        {word}
                      </span>
                    ))}
                  </div>
                </>
              ) : null}
            </div>
          </section>
        ) : null}
      </div>
    );
  }

  if (from === 'job' && !cvsLoading && cvs.length === 0) {
    return (
      <div className="cp-narrow">
        {heading}
        <div className="app-form">
          <Seg label="Where to start" options={STARTS} value={from} onChange={setFrom} />
          <div className="cp-empty">
            <p className="cp-h2">First, add your CV.</p>
            <p className="cp-soft">We use it to write about your real experience.</p>
            <Link href="/cv/upload" className="cp-btn" data-kind="blue">
              Upload a CV
            </Link>
          </div>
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
          void write();
        }}
      >
        <Seg
          label="Where to start"
          options={STARTS}
          value={from}
          onChange={(next) => {
            setFrom(next);
            setProblem(null);
          }}
        />

        {from === 'blank' ? (
          <div className="cp-panel">
            <h2 className="cp-h2">A clean page.</h2>
            <p className="cp-soft mt-2 max-w-[48ch]">
              We’ll add your name and contact details{cvs.length > 0 ? ' from your CV' : ''}. You write the rest, and it
              saves as you go.
            </p>
          </div>
        ) : from === 'mine' && uploading ? (
          <div>
            <CoverLetterUploadForm
              onExtracted={(found) => {
                setMine(found.content);
                if (found.job_title) setTitle(found.job_title);
                if (found.company_name) setCompany(found.company_name);
                setUploading(false);
              }}
            />
            <button type="button" className="cp-link mt-3 min-h-[44px]" onClick={() => setUploading(false)}>
              Paste it instead
            </button>
          </div>
        ) : (
          <div>
            <label>
              <span className="cp-label">{from === 'job' ? 'Job description' : 'Your current letter'}</span>
              <textarea
                ref={textRef}
                key={from}
                className="cp-field"
                rows={7}
                value={from === 'job' ? job : mine}
                placeholder={
                  from === 'job'
                    ? 'Paste the whole job advert here.'
                    : 'Paste your letter here. We’ll make it clearer and stronger.'
                }
                aria-invalid={problem ? true : undefined}
                aria-describedby={problem ? 'new-letter-problem' : undefined}
                onChange={(e) => {
                  (from === 'job' ? setJob : setMine)(e.target.value);
                  setProblem(null);
                }}
              />
            </label>
            {from === 'mine' ? (
              <button type="button" className="cp-link mt-2 min-h-[44px]" onClick={() => setUploading(true)}>
                Upload a file instead
              </button>
            ) : null}
          </div>
        )}

        {from === 'blank' ? null : (
          <>
            <div>
              <span className="cp-label">Tone</span>
              <Chips label="Tone" options={TONES} value={tone} onChange={setTone} />
            </div>
            <div>
              <span className="cp-label">Length</span>
              <Seg label="Length" options={LENGTHS} value={length} onChange={setLength} />
            </div>
            <label>
              <span className="cp-label">
                Anything to highlight? <span>Optional</span>
              </span>
              <input
                className="cp-field"
                value={highlight}
                placeholder="For example, leading a team"
                onChange={(e) => setHighlight(e.target.value)}
              />
            </label>
            <details className="app-more">
              <summary>Add who it’s for{from === 'job' && cvs.length > 1 ? ', or change the CV' : ''}</summary>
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
                  <span className="cp-label">Hiring manager</span>
                  <input className="cp-field" value={manager} onChange={(e) => setManager(e.target.value)} />
                </label>
                {from === 'job' && cvs.length > 1 ? (
                  <label>
                    <span className="cp-label">Based on</span>
                    <select className="cp-field" value={cvId ?? ''} onChange={(e) => setPickedCv(e.target.value)}>
                      {cvs.map((cv) => (
                        <option key={cv.id} value={cv.id}>
                          {cv.name}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
              </div>
            </details>
          </>
        )}

        {problem ? (
          <p id="new-letter-problem" role="alert" className="cp-problem">
            {problem.message}{' '}
            {problem.credits ? (
              <Link href="/settings/credits" className="font-semibold underline">
                Get more credits
              </Link>
            ) : null}
          </p>
        ) : null}

        <div className="app-actions">
          <button type="submit" className="cp-btn" data-kind="blue" data-size="big" disabled={cvsLoading}>
            {{ job: 'Write my letter', mine: 'Improve my letter', blank: 'Open a blank letter' }[from]}
          </button>
          {from === 'job' ? (
            <Link href="/cover-letters/new/upload" className="cp-btn text-[var(--cp-link)]" data-kind="plain" data-size="big">
              Upload a letter instead
            </Link>
          ) : null}
        </div>
      </form>
    </div>
  );
}
