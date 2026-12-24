'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Seg } from '@/components/app/parts';
import { useToast } from '@/components/ui/toast';
import { useGenerateQuiz, useStartInterviewSession, type ProfileDashboardData } from '@/hooks/useInterview';
import { PREP_TOPIC_ALL, quizHref, quizReviewHref } from '@/lib/interview/prep-topic-query';
import { plainInterviewError } from '@/lib/interview/plain-error';
import type { PrepTopic } from './PrepTopics';

type Mode = 'practice' | 'realistic';
const MODES = [
  ['practice', 'Practice'],
  ['realistic', 'Realistic'],
] as const;

const day = (value: unknown) =>
  typeof value === 'string' ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) : '';

/** Quick quiz, mock interview, and how earlier ones went. */
export function PrepTest({
  profileId,
  data,
  topics,
  topic,
  onTopic,
}: {
  profileId: string;
  data: ProfileDashboardData;
  topics: PrepTopic[];
  topic: PrepTopic | null;
  onTopic: (id: string | null) => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const quiz = useGenerateQuiz();
  const mock = useStartInterviewSession();
  const [mode, setMode] = useState<Mode>('practice');

  const strategy = data.profile.blueprint_json?.interview_strategy;
  const filter = topic?.id ?? PREP_TOPIC_ALL;
  const openQuiz = data.in_progress_quiz?.quiz_id as string | undefined;
  const scores = data.quiz_attempts.filter((a) => a.completed_at).map((a) => Number(a.score) || 0);
  const openSession = data.sessions.find((s) => s.status === 'active' || s.status === 'paused');
  const lastReport = data.sessions.find((s) => s.status === 'completed');

  async function startQuiz() {
    try {
      const made = await quiz.mutateAsync({ profile_id: profileId, topic_id: topic?.id });
      router.push(quizHref(profileId, made.quiz.id, filter));
    } catch (e) {
      toast(plainInterviewError(e, 'We couldn’t make a quiz just now. Please try again.'), 'error');
    }
  }

  async function startMock() {
    try {
      const { session } = await mock.mutateAsync({
        profile_id: profileId,
        type: 'mock',
        mode,
        difficulty: strategy?.difficulty ?? 'job_level',
      });
      router.push(`/interview/${profileId}/session/${session.id}`);
    } catch (e) {
      toast(plainInterviewError(e, 'We couldn’t start the interview. Please try again.'), 'error');
    }
  }

  const history = [
    ...data.quiz_attempts
      .filter((a) => a.completed_at)
      .map((a) => ({
        id: a.id as string,
        at: a.completed_at as string,
        what: (a.quiz_title as string) || 'Quiz',
        kind: 'Quiz',
        score: a.score as number | null,
        href: quizReviewHref(profileId, a.quiz_id as string, a.id as string, PREP_TOPIC_ALL),
      })),
    ...data.sessions
      .filter((s) => s.status === 'completed')
      .map((s) => ({
        id: s.id as string,
        at: (s.completed_at ?? s.started_at) as string,
        what: 'Mock interview',
        kind: s.mode === 'realistic' ? 'Realistic' : 'Practice',
        score: s.overall_score as number | null,
        href: `/interview/${profileId}/report/${s.id as string}`,
      })),
  ].sort((a, b) => String(b.at).localeCompare(String(a.at)));

  return (
    <>
      <div className="prep-test">
        <section className="cp-panel" data-tone="azure">
          <div>
            <h2>Quick quiz</h2>
            <p className="cp-lead mt-2 max-w-[34ch]">
              A few short questions to see what sticks.
              {scores.length > 0 ? ` Best score so far: ${Math.max(...scores)}%.` : ''}
            </p>
            {topics.length > 1 ? (
              <label className="mt-5 block max-w-[320px]">
                <span className="cp-label">About</span>
                <select className="cp-field" value={filter} onChange={(e) => onTopic(e.target.value === PREP_TOPIC_ALL ? null : e.target.value)}>
                  <option value={PREP_TOPIC_ALL}>All topics</option>
                  {topics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            {openQuiz ? (
              <Link href={quizHref(profileId, openQuiz, PREP_TOPIC_ALL)} className="cp-btn" data-kind="blue">
                Finish your quiz
              </Link>
            ) : null}
            <button
              type="button"
              className="cp-btn"
              data-kind={openQuiz ? 'card' : 'blue'}
              disabled={quiz.isPending}
              onClick={() => void startQuiz()}
            >
              {quiz.isPending ? 'Writing your quiz…' : openQuiz ? 'New quiz' : 'Start a quiz'}
            </button>
          </div>
        </section>

        <section className="cp-panel" data-tone="dark">
          <div>
            <h2>Mock interview</h2>
            <p className="cp-lead mb-5 mt-2 max-w-[36ch]">
              {openSession
                ? 'You have an interview in progress. Your place is saved.'
                : `Up to ${strategy?.question_count ?? 10} questions, about ${strategy?.duration_minutes ?? 30} minutes. ${
                    mode === 'practice'
                      ? 'You get feedback after each answer.'
                      : 'You get your scores at the end, like the real thing.'
                  }`}
            </p>
            {openSession ? null : (
              <Seg label="Kind of mock interview" options={MODES} value={mode} onChange={setMode} className="max-w-[300px]" />
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {openSession ? (
              <Link href={`/interview/${profileId}/session/${openSession.id as string}`} className="cp-btn" data-kind="white">
                Carry on
              </Link>
            ) : (
              <button type="button" className="cp-btn" data-kind="white" disabled={mock.isPending} onClick={() => void startMock()}>
                {mock.isPending ? 'Getting ready…' : 'Start the interview'}
              </button>
            )}
            {lastReport ? (
              <Link
                href={`/interview/${profileId}/report/${lastReport.id as string}`}
                className="cp-btn !bg-[#2a2d35] !text-white"
              >
                See last report
              </Link>
            ) : null}
          </div>
        </section>
      </div>

      {history.length > 0 ? (
        <section className="mt-14">
          <h2 className="cp-h2 mb-5">How you’ve done</h2>
          <div className="cp-list">
            {history.map((h) => (
              <Link key={h.id} href={h.href} className="cp-row">
                <span className="cp-grow">
                  <b>{h.what}</b>
                  <span className="cp-small block">{[h.kind, day(h.at)].filter(Boolean).join(', ')}</span>
                </span>
                {h.score == null ? null : <b>{h.score}%</b>}
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
