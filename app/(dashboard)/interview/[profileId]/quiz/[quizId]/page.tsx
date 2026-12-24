'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Tick } from '@/components/app/parts';
import { FullScreen } from '@/components/interview/FullScreen';
import { useQuizAttempt, useSaveQuizDraft } from '@/hooks/useInterview';
import { apiFetch } from '@/lib/api-fetch';
import { parsePrepTopicParam, prepDashboardHref, quizReviewHref } from '@/lib/interview/prep-topic-query';

interface Question {
  id: string;
  question_type: string;
  question_text: string;
  options_json?: string[] | null;
}

const MANY = '|||';

function optionsOf(q: Question): [string, string][] {
  if (q.question_type === 'true_false') {
    return [
      ['true', 'True'],
      ['false', 'False'],
    ];
  }
  return (Array.isArray(q.options_json) ? q.options_json : []).map((o) => [o, o]);
}

export default function InterviewQuizPage() {
  const { profileId, quizId } = useParams<{ profileId: string; quizId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const topic = parsePrepTopicParam(useSearchParams().get('topic'));
  const back = prepDashboardHref(profileId, 'test', topic);

  const quiz = useQuery({
    queryKey: ['interview-quiz', quizId],
    queryFn: () => apiFetch<{ quiz: { title?: string }; questions: Question[] }>(`/api/interview/quizzes/${quizId}`),
  });
  const attempt = useQuizAttempt(quizId);
  const { mutate: saveDraft } = useSaveQuizDraft(quizId);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState<'open' | 'marking' | 'failed'>('open');
  const heading = useRef<HTMLHeadingElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loaded = useRef(false);

  // Carry on where they left off.
  const saved = attempt.data?.attempt?.answers_json;
  useEffect(() => {
    if (loaded.current || !attempt.data) return;
    loaded.current = true;
    if (saved?.answers) setAnswers(saved.answers);
    if (typeof saved?.current_step === 'number') setStep(saved.current_step);
  }, [attempt.data, saved]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  if (quiz.isError || (quiz.data && quiz.data.questions.length === 0)) {
    return (
      <div className="cp-empty">
        <p className="cp-h2">We couldn’t load this quiz.</p>
        <Link href={back} className="cp-btn" data-kind="blue">
          Back to practice
        </Link>
      </div>
    );
  }
  if (!quiz.data || attempt.isLoading) {
    return <div className="cp-wait h-96" role="status" aria-label="Loading" />;
  }

  const { questions } = quiz.data;
  const at = Math.min(step, questions.length - 1);
  const question = questions[at];
  const options = optionsOf(question);
  const many = question.question_type === 'multiple_select';
  const answer = answers[question.id] ?? '';
  const picked = many ? answer.split(MANY).filter(Boolean) : [answer];
  const last = at === questions.length - 1;

  function keep(nextAnswers: Record<string, string>, nextStep: number) {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => saveDraft({ answers: nextAnswers, current_step: nextStep }), 600);
  }

  function pick(value: string) {
    const nextValue = many
      ? (picked.includes(value) ? picked.filter((p) => p !== value) : [...picked, value]).join(MANY)
      : value;
    const next = { ...answers, [question.id]: nextValue };
    setAnswers(next);
    keep(next, at);
  }

  function goTo(next: number) {
    setStep(next);
    keep(answers, next);
    heading.current?.focus();
  }

  async function finish() {
    if (timer.current) clearTimeout(timer.current);
    setPhase('marking');
    try {
      const { attempt: made } = await apiFetch<{ attempt?: { id?: string } }>(`/api/interview/quizzes/${quizId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers: questions.map((q) => ({ question_id: q.id, answer: answers[q.id] ?? '' })) }),
      });
      void queryClient.invalidateQueries({ queryKey: ['interview-profile', profileId] });
      void queryClient.invalidateQueries({ queryKey: ['interview-profiles'] });
      queryClient.removeQueries({ queryKey: ['interview-quiz-attempt', quizId] });
      router.replace(made?.id ? quizReviewHref(profileId, quizId, made.id, topic) : back);
    } catch {
      setPhase('failed');
    }
  }

  function leave() {
    // Don't lose the answer from the last half second.
    if (timer.current) clearTimeout(timer.current);
    saveDraft(
      { answers, current_step: at },
      { onSettled: () => queryClient.removeQueries({ queryKey: ['interview-quiz-attempt', quizId] }) }
    );
    void queryClient.invalidateQueries({ queryKey: ['interview-profile', profileId] });
    router.push(back);
  }

  return (
    <FullScreen
      closeLabel="Close the quiz"
      onClose={leave}
      progress={((at + (answer ? 1 : 0)) / questions.length) * 100}
      aside={
        <p>
          {at + 1} of {questions.length}
        </p>
      }
    >
      <h1 ref={heading} tabIndex={-1} id="quiz-question">
        {question.question_text}
      </h1>
      {many ? <p className="cp-soft mt-3">Pick all that apply.</p> : null}
      <div className="prep-options" role={many ? 'group' : 'radiogroup'} aria-labelledby="quiz-question">
        {options.map(([value, label]) => (
          <button
            key={value}
            type="button"
            role={many ? 'checkbox' : 'radio'}
            aria-checked={picked.includes(value)}
            disabled={phase === 'marking'}
            onClick={() => pick(value)}
          >
            {label}
            {picked.includes(value) ? <Tick /> : null}
          </button>
        ))}
        {options.length === 0 ? <p className="cp-soft text-center">This question can’t be shown. You can skip it.</p> : null}
      </div>
      {phase === 'failed' ? (
        <p role="alert" className="cp-problem mt-6">
          We couldn’t mark your quiz. Your answers are saved, so please try again.
        </p>
      ) : null}
      <div className="app-actions mt-8 justify-center">
        {at > 0 ? (
          <button type="button" className="cp-btn" disabled={phase === 'marking'} onClick={() => goTo(at - 1)}>
            Back
          </button>
        ) : null}
        <button
          type="button"
          className="cp-btn"
          data-kind={answer || last ? 'blue' : undefined}
          disabled={phase === 'marking'}
          onClick={() => (last ? void finish() : goTo(at + 1))}
        >
          {phase === 'marking' ? 'Marking your quiz…' : last ? 'See my score' : answer ? 'Next' : 'Skip'}
        </button>
      </div>
    </FullScreen>
  );
}
