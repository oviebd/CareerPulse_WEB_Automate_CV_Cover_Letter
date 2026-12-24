'use client';

import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { BackLink, Ring } from '@/components/app/parts';
import { useToast } from '@/components/ui/toast';
import { useGenerateQuiz } from '@/hooks/useInterview';
import { apiFetch } from '@/lib/api-fetch';
import { plainInterviewError } from '@/lib/interview/plain-error';
import { parsePrepTopicParam, prepDashboardHref, quizHref, topicIdForApi } from '@/lib/interview/prep-topic-query';

interface Review {
  attempt: { id: string; quiz_title?: string; score?: number };
  review: {
    id: string;
    question_text: string;
    user_answer: string;
    correct_answer: unknown;
    explanation?: string | null;
    correct: boolean;
  }[];
}

function words(value: unknown): string {
  if (Array.isArray(value)) return value.map(words).join(', ');
  if (value === true || value === 'true') return 'True';
  if (value === false || value === 'false') return 'False';
  return value == null ? '' : String(value).split('|||').join(', ');
}

export default function QuizReviewPage() {
  const { profileId, quizId, attemptId } = useParams<{ profileId: string; quizId: string; attemptId: string }>();
  const router = useRouter();
  const { toast } = useToast();
  const generate = useGenerateQuiz();
  const topic = parsePrepTopicParam(useSearchParams().get('topic'));
  const back = prepDashboardHref(profileId, 'test', topic);
  const { data, isError } = useQuery({
    queryKey: ['interview-quiz-review', quizId, attemptId],
    queryFn: () => apiFetch<Review>(`/api/interview/quizzes/${quizId}/attempts/${attemptId}`),
  });

  if (isError) {
    return (
      <div className="cp-empty">
        <p className="cp-h2">We couldn’t load this result.</p>
        <Link href={back} className="cp-btn" data-kind="blue">
          Back to practice
        </Link>
      </div>
    );
  }
  if (!data) return <div className="cp-narrow cp-wait h-96" role="status" aria-label="Loading" />;

  const right = data.review.filter((r) => r.correct).length;
  const score = data.attempt.score ?? 0;

  async function another() {
    try {
      const made = await generate.mutateAsync({ profile_id: profileId, topic_id: topicIdForApi(topic) });
      router.push(quizHref(profileId, made.quiz.id, topic));
    } catch (e) {
      toast(plainInterviewError(e, 'We couldn’t make a quiz just now. Please try again.'), 'error');
    }
  }

  return (
    <div className="cp-narrow">
      <BackLink href={back}>Practice</BackLink>
      <div className="cp-rise flex flex-col items-center text-center">
        <Ring value={score} size={190} label={`${score}%`} />
        <h1 className="cp-title mt-7">{score === 100 ? 'Perfect.' : score > 50 ? 'Nicely done.' : 'A good start.'}</h1>
        <p className="cp-lead mt-2.5">
          You got {right} out of {data.review.length}.
        </p>
        <div className="mb-10 mt-7 flex flex-wrap justify-center gap-2">
          <Link href={back} className="cp-btn" data-kind="blue">
            Back to practice
          </Link>
          <button type="button" className="cp-btn" disabled={generate.isPending} onClick={() => void another()}>
            {generate.isPending ? 'Writing your quiz…' : 'New quiz'}
          </button>
        </div>
      </div>
      <ul className="flex flex-col gap-2.5">
        {data.review.map((r) => (
          <li key={r.id} className="rounded-[22px] bg-[var(--cp-ground)] px-6 py-5">
            <b className="block font-semibold">{r.question_text}</b>
            <span className={r.correct ? 'cp-good mt-1 block' : 'cp-bad mt-1 block'}>
              {r.correct ? 'Right: ' : 'The answer is: '}
              {words(r.correct_answer) || words(r.user_answer)}
            </span>
            {r.correct ? null : (
              <span className="cp-soft block">{words(r.user_answer) ? `You said: ${words(r.user_answer)}` : 'You skipped this one.'}</span>
            )}
            {r.explanation ? <span className="cp-soft mt-2 block">{r.explanation}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
