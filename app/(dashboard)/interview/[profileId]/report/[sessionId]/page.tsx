'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { BackLink, Chevron, Ring } from '@/components/app/parts';
import { useInterviewSession } from '@/hooks/useInterview';
import type { FinalReport } from '@/types/interview';
import '@/components/interview/interview.css';

const NUMBERS = ['Nothing', 'One thing', 'Two things', 'Three things', 'Four things', 'Five things'];

export default function InterviewReportPage() {
  const { profileId, sessionId } = useParams<{ profileId: string; sessionId: string }>();
  const { data, isError, refetch } = useInterviewSession(sessionId);
  const [open, setOpen] = useState<number | null>(0);

  if (isError) {
    return (
      <div className="cp-empty">
        <p className="cp-h2">We couldn’t load your report.</p>
        <button type="button" className="cp-btn" data-kind="blue" onClick={() => void refetch()}>
          Try again
        </button>
      </div>
    );
  }
  if (!data) return <div className="cp-wait h-96" role="status" aria-label="Loading" />;

  const report = data.session.evaluation_json as FinalReport | null;
  const back = <BackLink href={`/interview/${profileId}?tab=test`}>Practice</BackLink>;
  if (!report) {
    return (
      <>
        {back}
        <div className="cp-empty">
          <p className="cp-h2">There’s no report yet.</p>
          <p className="cp-soft">Finish the interview and it will be here.</p>
          <Link href={`/interview/${profileId}/session/${sessionId}`} className="cp-btn" data-kind="blue">
            Go to the interview
          </Link>
        </div>
      </>
    );
  }

  const score = report.readiness_score ?? (data.session.overall_score as number | null);
  const polish = report.weaknesses ?? [];
  const well = report.strengths ?? [];
  const advice = report.recommendations ?? [];

  return (
    <>
      {back}
      <div className="cp-panel prep-next cp-rise !mt-2" data-tone="dark">
        <div>
          <h1>
            {(score ?? 0) >= 70 ? 'That went well.' : (score ?? 0) >= 45 ? 'A solid start.' : 'Good practice.'}
            <span>
              {polish.length > 0 ? `${NUMBERS[polish.length] ?? 'A few things'} to polish.` : 'Keep it up.'}
            </span>
          </h1>
          <Link href={`/interview/${profileId}?tab=test`} className="cp-btn mt-7" data-kind="white">
            Practise again
          </Link>
        </div>
        {score == null ? null : <Ring value={score} size={190} color="#8fb2fa" track="#33373f" label={`${score}%`} />}
      </div>

      <div className="prep-lists">
        {well.length > 0 ? (
          <section data-tone="good">
            <h2 className="cp-h2">What you do well</h2>
            <ul>
              {well.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </section>
        ) : null}
        {polish.length > 0 ? (
          <section data-tone="next">
            <h2 className="cp-h2">What to polish</h2>
            <ul>
              {polish.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
      {advice.length > 0 ? (
        <section className="cp-panel mt-5" data-tone="azure">
          <h2 className="cp-h2">Try this next</h2>
          <ul className="mt-4 flex flex-col gap-3 text-[19px]">
            {advice.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {report.dimensions?.length ? (
        <section className="mt-[72px]">
          <h2 className="cp-h2 mb-6">How you scored</h2>
          <div className="prep-scores">
            {report.dimensions.map((d) => (
              <div key={d.name}>
                <p className="mb-2.5 flex justify-between gap-4 font-semibold">
                  <span>{d.name}</span>
                  <span>
                    {d.score} <span className="cp-soft font-normal">out of 10</span>
                  </span>
                </p>
                <span className="cp-bar" aria-hidden>
                  <span style={{ width: `${Math.max(0, Math.min(10, d.score)) * 10}%` }} />
                </span>
                {d.feedback ? <p className="cp-small mt-2.5">{d.feedback}</p> : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {report.question_review?.length ? (
        <section className="mt-[72px]">
          <h2 className="cp-h2 mb-6">Question by question</h2>
          <div className="prep-qs">
            {report.question_review.map((q, i) => (
              <article key={`${i}-${q.question}`} className="prep-q">
                <h3>
                  <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                    <span>
                      {q.question}
                      <small>{q.score} out of 10</small>
                    </span>
                    <Chevron size={20} dir="down" />
                  </button>
                </h3>
                {open === i ? (
                  <div className="prep-q-body flex flex-col gap-3">
                    {q.answer_summary ? (
                      <p>
                        <b className="font-semibold">You said:</b> {q.answer_summary}
                      </p>
                    ) : null}
                    <p>
                      <b className="font-semibold">Our feedback:</b> {q.feedback}
                    </p>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
