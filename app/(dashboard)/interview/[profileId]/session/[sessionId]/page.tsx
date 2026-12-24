'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { AnswerBox, type Answer } from '@/components/interview/AnswerBox';
import { FullScreen } from '@/components/interview/FullScreen';
import {
  useCompleteInterviewSession,
  useDebouncedSessionDraft,
  useInterviewSession,
  useResumeInterviewSession,
  useSubmitInterviewAnswer,
} from '@/hooks/useInterview';
import { usePauseInterviewOnLeave } from '@/hooks/usePauseInterviewOnLeave';
import { clock, useSessionClock } from '@/hooks/useSessionClock';
import { plainInterviewError } from '@/lib/interview/plain-error';
import type { InterviewTurnResult } from '@/types/interview';
import '@/components/applications/applications.css';

interface Feedback {
  text: string;
  /** Out of 10; only in practice. */
  score?: number;
  good: string[];
  next: string[];
  over: boolean;
}

export default function InterviewSessionPage() {
  const { profileId, sessionId } = useParams<{ profileId: string; sessionId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data, isError, refetch } = useInterviewSession(sessionId);
  const submit = useSubmitInterviewAnswer(sessionId);
  const complete = useCompleteInterviewSession(sessionId);
  const resume = useResumeInterviewSession(sessionId);
  const saveDraft = useDebouncedSessionDraft(sessionId);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [loadingNext, setLoadingNext] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  /** Kept until it has been sent, so a failed try loses nothing. */
  const [unsent, setUnsent] = useState<string | null>(null);

  const session = data?.session;
  const status = session?.status as string | undefined;
  const skipPause = useRef(false);
  const { clearLeavePause } = usePauseInterviewOnLeave(sessionId, status, skipPause);
  const back = `/interview/${profileId}?tab=test`;
  const report = `/interview/${profileId}/report/${sessionId}`;

  const finish = useCallback(async () => {
    skipPause.current = true;
    setProblem(null);
    setFinishing(true);
    try {
      await complete.mutateAsync();
      void queryClient.invalidateQueries({ queryKey: ['interview-profile', profileId] });
      void queryClient.invalidateQueries({ queryKey: ['interview-profiles'] });
      await queryClient.invalidateQueries({ queryKey: ['interview-session', sessionId] });
      router.replace(report);
    } catch (e) {
      skipPause.current = false;
      setFinishing(false);
      setProblem(plainInterviewError(e, 'We couldn’t write your report. Your answers are saved, so please try again.'));
    }
  }, [complete, profileId, queryClient, report, router, sessionId]);

  const left = useSessionClock({
    minutes: (session?.duration_minutes as number) ?? 25,
    elapsed: (session?.elapsed_seconds as number) ?? 0,
    startedAt: (session?.timer_started_at as string) ?? null,
    running: status === 'active' && !finishing,
    onTimeUp: () => void finish(),
  });

  useEffect(() => {
    if (status === 'completed' && !finishing) router.replace(report);
  }, [finishing, report, router, status]);

  if (isError) {
    return (
      <div className="cp-empty">
        <p className="cp-h2">We couldn’t load this interview.</p>
        <Link href={back} className="cp-btn" data-kind="blue">
          Back to practice
        </Link>
      </div>
    );
  }
  if (!data || status === 'completed') return <div className="cp-wait h-96" role="status" aria-label="Loading" />;

  const question = data.current_question;
  const number = (session!.question_count as number) || 1;
  const total = Math.max((session!.target_question_count as number) ?? 8, number);
  const paused = status === 'paused';

  async function carryOn() {
    setProblem(null);
    clearLeavePause();
    try {
      await resume.mutateAsync();
    } catch (e) {
      setProblem(plainInterviewError(e, 'We couldn’t carry on just now. Please try again.'));
    }
    await refetch();
  }

  async function send(answer: Answer) {
    setProblem(null);
    setUnsent(answer.transcript ?? answer.text_answer ?? null);
    try {
      const result = await submit.mutateAsync(answer);
      setUnsent(null);
      const turn = result.feedback as unknown as InterviewTurnResult | null;
      const practice = session!.mode === 'practice';
      setFeedback({
        text: result.instant_feedback,
        score: result.overall_score,
        good: practice ? (turn?.strengths ?? []) : [],
        next: practice ? [...(turn?.weaknesses ?? []), ...(turn?.missing_points ?? [])].slice(0, 3) : [],
        over: result.complete,
      });
    } catch (e) {
      setProblem(plainInterviewError(e, 'We couldn’t send your answer. It’s still here, so please try again.'));
    }
  }

  async function nextQuestion() {
    setLoadingNext(true);
    await refetch();
    setLoadingNext(false);
    setFeedback(null);
  }

  const alert = problem ? (
    <p role="alert" className="cp-problem">
      {problem}
    </p>
  ) : null;

  const wait = finishing ? 'Writing your report…' : submit.isPending ? 'Reading your answer…' : null;
  const answered = number - (feedback ? 0 : 1);

  return (
    <FullScreen
      dark
      closeLabel="Leave. Your place is saved."
      onClose={() => {
        void queryClient.invalidateQueries({ queryKey: ['interview-profile', profileId] });
        router.push(back);
      }}
      progress={(answered / total) * 100}
      aside={
        <>
          <p>
            {number} of {total}
          </p>
          <p className="cp-soft hidden sm:block">{clock(left)} left</p>
          {paused || wait ? null : (
            <button type="button" className="cp-btn" data-size="small" onClick={() => void finish()}>
              Finish now
            </button>
          )}
        </>
      }
    >
      {wait ? (
        <div className="flex flex-col items-center gap-6" role="status">
          <span className="cp-spin" aria-hidden />
          <h1>{wait}</h1>
        </div>
      ) : paused ? (
        <div className="cp-rise flex flex-col items-center gap-9">
          <h1>
            Paused.
            <span>Your time has stopped, and your place is saved.</span>
          </h1>
          {alert}
          <div className="app-actions justify-center">
            <button type="button" className="cp-btn" data-kind="white" disabled={resume.isPending} onClick={() => void carryOn()}>
              Carry on
            </button>
            <button type="button" className="cp-btn" onClick={() => void finish()}>
              Finish and see my report
            </button>
          </div>
        </div>
      ) : feedback ? (
        <div className="cp-rise flex w-full flex-col items-center gap-8" role="status">
          <h1>
            {feedback.score == null ? 'Thank you.' : feedback.score >= 8 ? 'Great answer.' : feedback.score >= 6 ? 'Good answer.' : 'A good try.'}
            {feedback.score == null ? null : <span>{feedback.score} out of 10.</span>}
          </h1>
          <p className="max-w-[62ch] text-center text-[19px]">{feedback.text}</p>
          {feedback.good.length + feedback.next.length > 0 ? (
            <div className="prep-notes">
              {feedback.good.length > 0 ? (
                <section>
                  <h2>What worked</h2>
                  {feedback.good.map((s) => (
                    <p key={s}>{s}</p>
                  ))}
                </section>
              ) : null}
              {feedback.next.length > 0 ? (
                <section>
                  <h2 style={{ color: '#f5b98a' }}>Try next time</h2>
                  {feedback.next.map((s) => (
                    <p key={s}>{s}</p>
                  ))}
                </section>
              ) : null}
            </div>
          ) : null}
          {alert}
          {feedback.over ? (
            <button type="button" className="cp-btn" data-kind="white" onClick={() => void finish()}>
              See my report
            </button>
          ) : (
            <button type="button" className="cp-btn" data-kind="white" disabled={loadingNext} onClick={() => void nextQuestion()}>
              Next question
            </button>
          )}
        </div>
      ) : question ? (
        <div key={question.id as string} className="cp-rise flex w-full flex-col items-center gap-10">
          <h1>{question.question_text as string}</h1>
          <AnswerBox
            sessionId={sessionId}
            draft={unsent ?? (session!.draft_answer as string) ?? ''}
            onDraft={saveDraft}
            onSend={(a) => void send(a)}
          />
          {alert}
        </div>
      ) : (
        <div className="cp-rise flex flex-col items-center gap-9">
          <h1>
            That was the last question.
            <span>Let’s see how you did.</span>
          </h1>
          {alert}
          <button type="button" className="cp-btn" data-kind="white" onClick={() => void finish()}>
            See my report
          </button>
        </div>
      )}
    </FullScreen>
  );
}
