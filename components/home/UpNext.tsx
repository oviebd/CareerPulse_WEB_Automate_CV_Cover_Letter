'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useCoreCVVersions } from '@/hooks/useCV';
import { useInterviewDashboard } from '@/hooks/useInterview';
import { apiFetch } from '@/lib/api-fetch';
import { buildATSReport } from '@/lib/cv-ats';
import { plainText } from '@/lib/cv-text-format';
import { profileToUniversalCV } from '@/lib/cv-universal-bridge';
import { fixesHeadline, upcomingInterview } from '@/lib/home';
import { useAuthStore } from '@/stores/useAuthStore';
import type { CVProfile } from '@/types';
import type { Job } from '@/types/database';

const WAVE = [30, 55, 80, 45, 95, 60, 35, 70, 100, 50, 75, 40, 85, 60, 30, 50, 70, 35, 55, 25, 40, 30, 20, 30, 20, 25, 20, 20, 20, 20];

function InterviewTile({ jobs }: { jobs: Job[] }) {
  const { data } = useInterviewDashboard();
  const next = useMemo(() => upcomingInterview(jobs, data?.profiles ?? [], new Date()), [jobs, data]);
  return (
    <article className="home-tile" data-tone="dark">
      <div className="home-tile-text">
        <p>{next?.when ? `Your interview is ${next.when}` : 'Interview prep'}</p>
        <h2>
          {next
            ? `Get ready for your ${next.company ? `${next.company} ` : ''}interview.`
            : 'Practise before it counts.'}
        </h2>
        <Link href={next?.href ?? '/interview'} className="cp-btn" data-kind="white">
          Practise now
        </Link>
      </div>
      <div className="home-tile-art cp-scroll-up" aria-hidden>
        <div className="home-card-back" />
        <div className="home-card-mid" />
        <div className="home-card-front">
          <p>Practice question</p>
          <p>Tell me about something that didn’t go to plan. What did you change?</p>
          <div className="home-wave">
            {WAVE.map((height, i) => (
              <span key={i} data-heard={i < 15 || undefined} style={{ height: `${height}%` }} />
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}

function CvTile() {
  const { data: cvs = [] } = useCoreCVVersions();
  const latest = cvs[0];
  const { data: profile } = useQuery({
    queryKey: ['home-cv', latest?.id],
    queryFn: () => apiFetch<CVProfile | null>(`/api/cvs/profile?coreCvId=${encodeURIComponent(latest!.id)}`),
    enabled: Boolean(latest),
  });
  const view = useMemo(() => {
    if (!profile) return null;
    const cv = profileToUniversalCV(profile);
    return { cv, report: buildATSReport(cv) };
  }, [profile]);

  if (!latest) return null;
  const job = view?.cv.experience?.[0];
  return (
    <article className="home-tile" data-tone="azure">
      <div className="home-tile-text">
        <p>{latest.name}</p>
        <h2>{view ? fixesHeadline(view.report.suggestions.length) : 'Pick up where you left off.'}</h2>
        <Link href={`/cv/edit/${latest.id}`} className="cp-btn" data-kind="blue">
          Continue editing
        </Link>
      </div>
      {view ? (
        <div className="home-tile-art cp-scroll-up" aria-hidden>
          <div className="home-mini-cv">
            <p className="home-mini-name">{view.cv.personal.fullName || 'Your name'}</p>
            <p className="home-mini-title">{view.cv.personal.title}</p>
            <hr />
            {view.cv.summary?.trim() ? (
              <>
                <b>Summary</b>
                <p className="home-mini-long">{plainText(view.cv.summary)}</p>
              </>
            ) : null}
            {job ? (
              <>
                <b>Experience</b>
                <p className="home-mini-job">{[job.role, job.company].filter(Boolean).join(', ')}</p>
                <p className="home-mini-long">{plainText(job.bullets?.[0] ?? '')}</p>
              </>
            ) : null}
          </div>
          <div className="home-score">
            <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
              <circle cx="24" cy="24" r="20" stroke="#E4E7ED" strokeWidth="5" />
              <circle
                cx="24"
                cy="24"
                r="20"
                stroke="#2563EB"
                strokeWidth="5"
                strokeLinecap="round"
                pathLength="100"
                strokeDasharray={`${view.report.score} 100`}
                transform="rotate(-90 24 24)"
              />
            </svg>
            <div>
              <b>{view.report.score}</b>
              <p>CV score</p>
            </div>
          </div>
        </div>
      ) : null}
    </article>
  );
}

/** The two things most worth doing next. */
export function UpNext({ jobs }: { jobs: Job[] }) {
  const canPractise = useAuthStore((s) => s.profile?.can_use_interview_prep !== false);
  return (
    <section aria-label="Up next" className="home-tiles">
      {canPractise ? <InterviewTile jobs={jobs} /> : null}
      <CvTile />
    </section>
  );
}
