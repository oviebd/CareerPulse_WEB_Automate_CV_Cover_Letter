'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Chevron, Waiting } from '@/components/app/parts';
import { RichTextContent } from '@/components/shared/RichTextContent';
import { useToast } from '@/components/ui/toast';
import {
  useGeneratePrepQuestions,
  useReshapePrepQuestion,
  useUpdatePrepQuestionAnswer,
} from '@/hooks/useInterview';
import { displayPrepAnswer, PREP_ANSWER_MAX_CHARS, type PrepReshapeTone } from '@/lib/interview/prep-answer';
import { plainInterviewError } from '@/lib/interview/plain-error';
import type { PrepQuestion } from '@/types/interview';
import type { PrepTopic } from './PrepTopics';

const REWRITES = [
  ['concise', 'Make it shorter'],
  ['easy', 'Make it simpler'],
  ['confident', 'More confident'],
] as const satisfies readonly (readonly [PrepReshapeTone, string])[];

const plain = (value: string) => {
  const text = value.replace(/_/g, ' ').trim().toLowerCase().replace('behavioral', 'behavioural');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

function Question({
  profileId,
  question: q,
  open,
  onToggle,
}: {
  profileId: string;
  question: PrepQuestion;
  open: boolean;
  onToggle: () => void;
}) {
  const { toast } = useToast();
  const save = useUpdatePrepQuestionAnswer(profileId);
  const reshape = useReshapePrepQuestion();
  const [draft, setDraft] = useState<string | null>(null);
  const answer = displayPrepAnswer(q);
  const busy = save.isPending || reshape.isPending;

  async function keep(text: string, message: string) {
    await save.mutateAsync({ questionId: q.id, answer_text: text });
    toast(message, 'success', {
      label: 'Undo',
      onClick: () =>
        save.mutate(
          { questionId: q.id, answer_text: answer },
          { onError: () => toast('We couldn’t undo that. Please try again.', 'error') }
        ),
    });
  }

  async function rewrite(tone: PrepReshapeTone) {
    try {
      const { answer_text } = await reshape.mutateAsync({
        questionId: q.id,
        draft: answer,
        tone,
        target_chars: tone === 'concise' ? 800 : 1000,
      });
      await keep(answer_text, 'Your answer is updated.');
    } catch (e) {
      toast(plainInterviewError(e, 'We couldn’t change it. Your answer is the same as before.'), 'error');
    }
  }

  async function saveDraft() {
    const text = draft?.trim();
    if (!text) return;
    try {
      if (text !== answer) await keep(text, 'Your answer is saved.');
      setDraft(null);
    } catch {
      toast('We couldn’t save that. Please try again.', 'error');
    }
  }

  return (
    <article className="prep-q">
      <h3>
        <button type="button" aria-expanded={open} onClick={onToggle}>
          <span>
            {q.question_text}
            <small>
              {[q.topic_name, plain(q.question_type), q.answer_source === 'user' ? 'Edited by you' : null]
                .filter((part, i, all) => part && all.indexOf(part) === i)
                .join(' · ')}
            </small>
          </span>
          <Chevron size={20} dir="down" />
        </button>
      </h3>
      {open ? (
        <div className="prep-q-body">
          {q.why_selected ? <p className="cp-soft mb-4 px-1">Why they might ask: {q.why_selected}</p> : null}
          <div className="prep-answer" aria-busy={busy}>
            <h4>A good answer</h4>
            {draft === null ? (
              <RichTextContent content={answer} className="max-w-[64ch] text-[18px]" />
            ) : (
              <textarea
                className="cp-field !bg-[var(--cp-ground)]"
                rows={8}
                aria-label="Your answer"
                autoFocus
                maxLength={PREP_ANSWER_MAX_CHARS}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
            )}
            {q.evidence_from_cv && q.relevance !== 'irrelevant' && draft === null ? (
              <p className="cp-small mt-3.5">From your CV: {q.evidence_from_cv}</p>
            ) : null}
          </div>
          <div className="app-actions mt-3.5">
            {draft === null ? (
              <>
                <button type="button" className="cp-btn" data-kind="dark" data-size="small" disabled={busy} onClick={() => setDraft(answer)}>
                  Edit
                </button>
                {REWRITES.map(([tone, label]) => (
                  <button
                    key={tone}
                    type="button"
                    className="cp-btn"
                    data-size="small"
                    disabled={busy}
                    onClick={() => void rewrite(tone)}
                  >
                    {reshape.isPending && reshape.variables?.tone === tone ? 'Rewriting…' : label}
                  </button>
                ))}
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="cp-btn"
                  data-kind="dark"
                  data-size="small"
                  disabled={busy || !draft.trim()}
                  onClick={() => void saveDraft()}
                >
                  {save.isPending ? 'Saving…' : 'Save'}
                </button>
                <button type="button" className="cp-btn" data-size="small" disabled={busy} onClick={() => setDraft(null)}>
                  Cancel
                </button>
              </>
            )}
          </div>
        </div>
      ) : null}
    </article>
  );
}

export function PrepQuestions({
  profileId,
  questions,
  topics,
  topic,
  onShowAll,
}: {
  profileId: string;
  questions: PrepQuestion[];
  topics: PrepTopic[];
  /** Only this topic's questions, or null for all. */
  topic: PrepTopic | null;
  onShowAll: () => void;
}) {
  const generate = useGeneratePrepQuestions(profileId);
  const [opened, setOpened] = useState<string | null | undefined>();

  const place = (q: PrepQuestion) => {
    const at = topics.findIndex((t) => t.id === q.topic_id);
    return at < 0 ? topics.length : at;
  };
  const shown = questions
    .filter((q) => !topic || q.topic_id === topic.id)
    .sort((a, b) => place(a) - place(b) || a.sequence - b.sequence);
  const open = opened === undefined ? shown[0]?.id : opened;

  const more = () => generate.mutate({ topic_id: topic?.id ?? null });
  const problem = generate.isError ? (
    <p role="alert" className="cp-problem mt-3">
      {plainInterviewError(generate.error, 'We couldn’t write questions just now. Please try again.')}{' '}
      {generate.error && 'status' in generate.error && generate.error.status === 402 ? (
        <Link href="/settings/credits" className="font-semibold underline">
          Get more credits
        </Link>
      ) : null}
    </p>
  ) : null;

  const filter = topic ? (
    <div className="mb-3.5 flex flex-wrap items-center gap-2.5">
      <span>Showing {topic.name}</span>
      <button type="button" className="cp-btn" data-size="small" onClick={onShowAll}>
        Show all
      </button>
    </div>
  ) : null;

  if (shown.length === 0) {
    return (
      <>
        {filter}
        {generate.isPending ? (
          <Waiting title="Writing your questions…">This can take up to a minute. Keep this page open.</Waiting>
        ) : (
          <div className="cp-empty">
            <p className="cp-h2">{topic ? `Practise ${topic.name}.` : 'Your questions go here.'}</p>
            <p className="cp-soft max-w-[44ch]">We’ll write likely questions, each with an answer to learn from.</p>
            <button type="button" className="cp-btn" data-kind="blue" onClick={more}>
              Write my questions
            </button>
          </div>
        )}
        {problem}
      </>
    );
  }

  return (
    <>
      {filter}
      <div className="prep-qs">
        {shown.map((q) => (
          <Question
            key={q.id}
            profileId={profileId}
            question={q}
            open={q.id === open}
            onToggle={() => setOpened(q.id === open ? null : q.id)}
          />
        ))}
      </div>
      {problem}
      <div className="mt-6 flex justify-center">
        <button type="button" className="cp-btn" disabled={generate.isPending} onClick={more}>
          {generate.isPending ? 'Writing more questions…' : 'More questions'}
        </button>
      </div>
    </>
  );
}
