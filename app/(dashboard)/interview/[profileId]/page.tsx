'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { BackLink, Menu, PageTitle, Ring, Seg, Waiting } from '@/components/app/parts';
import { ClarificationForm } from '@/components/interview/ClarificationForm';
import { parsePrepTab, type PrepTab } from '@/components/interview/prep-tabs';
import { PrepQuestions } from '@/components/interview/PrepQuestions';
import { PrepTest } from '@/components/interview/PrepTest';
import { PrepTopics, type PrepTopic } from '@/components/interview/PrepTopics';
import { Modal } from '@/components/ui/modal';
import { useDeleteWithUndo } from '@/hooks/useDeleteWithUndo';
import {
  useClarifyInterview,
  useInterviewProfile,
  usePrepareInterview,
  usePrepQuestions,
  useRetryInterview,
} from '@/hooks/useInterview';
import { ApiError } from '@/lib/api-fetch';
import { interviewDay } from '@/lib/home';
import { plainInterviewError } from '@/lib/interview/plain-error';
import { parsePrepTopicParam, PREP_TOPIC_ALL } from '@/lib/interview/prep-topic-query';
import { isTopicPrepProfile } from '@/lib/interview/topic-config';
import type { PrepQuestion } from '@/types/interview';
import '@/components/interview/interview.css';

const TABS = [
  ['topics', 'Topics'],
  ['questions', 'Questions'],
  ['test', 'Test yourself'],
] as const satisfies readonly (readonly [PrepTab, string])[];

/** Longer than this and the analysis has most likely stopped. */
const STUCK_AFTER = 5 * 60 * 1000;

export default function InterviewPrepPage() {
  const { profileId } = useParams<{ profileId: string }>();
  const router = useRouter();
  const search = useSearchParams();
  const { data, isLoading, error, refetch } = useInterviewProfile(profileId);
  const questionList = usePrepQuestions(profileId);
  const prepare = usePrepareInterview();
  const clarify = useClarifyInterview();
  const retry = useRetryInterview(profileId);
  const { remove } = useDeleteWithUndo(['interview-profiles']);
  const [asking, setAsking] = useState<'answers' | 'topics' | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const questions = useMemo(
    () => (questionList.data?.questions ?? []) as unknown as PrepQuestion[],
    [questionList.data]
  );

  if (isLoading) {
    return (
      <div role="status" aria-label="Loading">
        <div className="cp-wait h-36 max-w-[620px]" />
        <div className="cp-wait mt-10 h-80" />
      </div>
    );
  }

  if (!data) {
    const gone = error instanceof ApiError && error.status === 404;
    return (
      <div className="cp-empty">
        <p className="cp-h2">{gone ? 'This practice isn’t here any more.' : 'We couldn’t load your practice.'}</p>
        <p className="cp-soft">{gone ? 'It may have been deleted.' : 'Check your connection, then try again.'}</p>
        {gone ? (
          <Link href="/interview" className="cp-btn" data-kind="blue">
            All interview prep
          </Link>
        ) : (
          <button type="button" className="cp-btn" data-kind="blue" onClick={() => void refetch()}>
            Try again
          </button>
        )}
      </div>
    );
  }

  const { profile, readiness } = data;
  const topics = data.topics as unknown as PrepTopic[];
  const isTopic = isTopicPrepProfile(profile);
  const name = (isTopic ? profile.job_title : profile.company_name?.trim() || profile.job_title) || 'Interview prep';
  const day = interviewDay(profile, new Date());
  const soft = day ? `Interview ${day}.` : isTopic ? 'One step at a time.' : profile.job_title ? `${profile.job_title}.` : undefined;

  const tab = parsePrepTab(search.get('tab'));
  const topic = topics.find((t) => t.id === parsePrepTopicParam(search.get('topic'))) ?? null;
  const go = (next: PrepTab, topicId?: string | null) =>
    router.replace(
      `/interview/${profileId}?tab=${next}${topicId && topicId !== PREP_TOPIC_ALL ? `&topic=${topicId}` : ''}`,
      { scroll: false }
    );

  const setup = profile.clarification_json;
  const analyzing = profile.status === 'analyzing' || clarify.isPending || retry.isPending;
  const stuck =
    profile.status === 'analyzing' &&
    !clarify.isPending &&
    !retry.isPending &&
    Date.now() - new Date(profile.updated_at).getTime() > STUCK_AFTER;

  async function answer(answers: Record<string, string>) {
    setProblem(null);
    setAsking(null);
    try {
      await clarify.mutateAsync({ profile_id: profileId, answers });
    } catch (e) {
      setProblem(plainInterviewError(e, 'We couldn’t finish that. Please try again.'));
    }
    void refetch();
  }

  async function again() {
    setProblem(null);
    try {
      await retry.mutateAsync();
    } catch (e) {
      setProblem(plainInterviewError(e, 'That didn’t work. Please try again in a moment.'));
    }
    void refetch();
  }

  async function newTopics() {
    setProblem(null);
    setAsking(null);
    try {
      await prepare.mutateAsync({ profileId, force: Boolean(data?.plan) });
    } catch (e) {
      setProblem(plainInterviewError(e, 'We couldn’t find new topics. Your topics are the same as before.'));
    }
    void refetch();
  }

  const menu = (
    <Menu label="More">
      {profile.status === 'ready' && !isTopic && setup?.questions?.length ? (
        <button type="button" onClick={() => setAsking('answers')}>
          Change what you told us
        </button>
      ) : null}
      {profile.status === 'ready' && topics.length > 0 ? (
        <button type="button" onClick={() => setAsking('topics')}>
          Suggest new topics
        </button>
      ) : null}
      <button
        type="button"
        data-danger
        onClick={() => {
          remove(`/api/interview/profiles/${profileId}`, `${name} deleted.`);
          router.push('/interview');
        }}
      >
        Delete
      </button>
    </Menu>
  );

  const alert = problem ? (
    <p role="alert" className="cp-problem mt-6">
      {problem}
    </p>
  ) : null;

  if (profile.status !== 'ready') {
    const questionsToAsk = profile.status === 'needs_clarification' && setup?.questions?.length && !analyzing;
    return (
      <div className="cp-narrow">
        <BackLink href="/interview">Interview prep</BackLink>
        <PageTitle soft={questionsToAsk ? 'A few quick questions first.' : soft} actions={menu}>
          {name}.
        </PageTitle>
        {alert}
        <div className="mt-10">
          {questionsToAsk ? (
            <>
              <p className="cp-soft mb-2">Your CV didn’t cover these. Your answers make the practice more like you.</p>
              <ClarificationForm
                questions={setup.questions}
                initialAnswers={setup.answers}
                onSubmit={(a) => void answer(a)}
              />
            </>
          ) : analyzing && !stuck ? (
            <Waiting title="Finding likely topics…">This usually takes under a minute. The page updates by itself.</Waiting>
          ) : (
            <div className="cp-empty">
              <p className="cp-h2">{stuck ? 'This is taking too long.' : 'We couldn’t finish getting this ready.'}</p>
              <p className="cp-soft">Nothing is lost. Trying again usually works.</p>
              <button type="button" className="cp-btn" data-kind="blue" onClick={() => void again()}>
                Try again
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const done = topics.filter((t) => t.status === 'done').length;
  const score = readiness.overall;

  return (
    <>
      <BackLink href="/interview">Interview prep</BackLink>
      <PageTitle
        soft={soft}
        actions={
          <>
            <span className="flex items-center gap-[18px]">
              <Ring value={score} size={104} label={`${score}% ready`} />
              <span>
                <span className="cp-h3 block">
                  {score >= 85 ? 'You’re ready' : score >= 50 ? 'Nearly there' : score > 0 ? 'Good start' : 'Let’s begin'}
                </span>
                <span className="cp-soft">
                  {done} of {topics.length} {topics.length === 1 ? 'topic' : 'topics'} done
                </span>
              </span>
            </span>
            {menu}
          </>
        }
      >
        {name}.
      </PageTitle>
      {alert}

      {topics.length === 0 || prepare.isPending ? (
        <div className="mt-10">
          {prepare.isPending ? (
            <Waiting title="Finding likely topics…">This can take up to a minute. Keep this page open.</Waiting>
          ) : (
            <div className="cp-empty">
              <p className="cp-h2">Let’s find your topics.</p>
              <p className="cp-soft">We’ll suggest what this interview is likely to cover.</p>
              <button type="button" className="cp-btn" data-kind="blue" onClick={() => void newTopics()}>
                Suggest topics
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          <Seg
            label="Interview prep"
            options={TABS}
            value={tab}
            onChange={(next) => go(next)}
            className="cp-rise mb-8 mt-10 max-w-[620px]"
          />
          <div key={tab} className="cp-rise">
            {tab === 'topics' ? (
              <PrepTopics
                profileId={profileId}
                topics={topics}
                questionsFor={(id) => questions.filter((q) => q.topic_id === id).length}
                onPractise={(id) => go('questions', id)}
              />
            ) : tab === 'questions' ? (
              questionList.isLoading ? (
                <div className="cp-wait h-72" role="status" aria-label="Loading" />
              ) : (
                <PrepQuestions
                  key={topic?.id ?? PREP_TOPIC_ALL}
                  profileId={profileId}
                  questions={questions}
                  topics={topics}
                  topic={topic}
                  onShowAll={() => go('questions')}
                />
              )
            ) : (
              <PrepTest
                profileId={profileId}
                data={data}
                topics={topics}
                topic={topic}
                onTopic={(id) => go('test', id)}
              />
            )}
          </div>
        </>
      )}

      <Modal isOpen={asking === 'topics'} onClose={() => setAsking(null)} title="Suggest new topics?">
        <p className="cp-soft">This replaces your {topics.length} topics, and which ones are done.</p>
        <div className="app-actions mt-6">
          <button type="button" className="cp-btn" data-kind="blue" onClick={() => void newTopics()}>
            Replace my topics
          </button>
          <button type="button" className="cp-btn" onClick={() => setAsking(null)}>
            Cancel
          </button>
        </div>
      </Modal>
      <Modal isOpen={asking === 'answers'} onClose={() => setAsking(null)} title="What you told us" className="max-w-xl">
        <p className="cp-soft mb-2">Changing these finds your topics again.</p>
        <ClarificationForm
          questions={setup?.questions ?? []}
          initialAnswers={setup?.answers}
          onSubmit={(a) => void answer(a)}
          submitLabel="Update my practice"
        />
      </Modal>
    </>
  );
}
