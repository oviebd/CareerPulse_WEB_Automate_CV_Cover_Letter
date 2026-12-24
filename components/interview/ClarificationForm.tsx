'use client';

import { useState } from 'react';
import type { ClarificationQuestion } from '@/types/interview';
import '@/components/applications/applications.css';

/** The few things the CV didn't say. */
export function ClarificationForm({
  questions,
  initialAnswers,
  onSubmit,
  submitLabel = 'Get my practice',
}: {
  questions: ClarificationQuestion[];
  initialAnswers?: Record<string, string>;
  onSubmit: (answers: Record<string, string>) => void;
  submitLabel?: string;
}) {
  const [answers, setAnswers] = useState<Record<string, string>>(initialAnswers ?? {});
  const [missing, setMissing] = useState(false);

  return (
    <form
      className="app-form"
      onSubmit={(e) => {
        e.preventDefault();
        const gaps = questions.some((q) => !q.optional && !answers[q.id]?.trim());
        setMissing(gaps);
        if (!gaps) onSubmit(answers);
      }}
    >
      {questions.map((q) => (
        <label key={q.id}>
          <span className="cp-label">
            {q.question} {q.optional ? <span>Optional</span> : null}
          </span>
          <textarea
            className="cp-field"
            rows={2}
            value={answers[q.id] ?? ''}
            aria-invalid={(missing && !q.optional && !answers[q.id]?.trim()) || undefined}
            onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
          />
          {q.reason ? <span className="cp-small ml-1 mt-1.5 block">{q.reason}</span> : null}
        </label>
      ))}
      {missing ? (
        <p role="alert" className="cp-problem">
          Answer the questions that aren’t marked optional.
        </p>
      ) : null}
      <div>
        <button type="submit" className="cp-btn" data-kind="blue">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
