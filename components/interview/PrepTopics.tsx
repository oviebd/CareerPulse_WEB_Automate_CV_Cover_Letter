'use client';

import { useToast } from '@/components/ui/toast';
import { useUpdateTopic } from '@/hooks/useInterview';

export interface PrepTopic {
  id: string;
  name: string;
  status: string;
}

export function PrepTopics({
  profileId,
  topics,
  questionsFor,
  onPractise,
}: {
  profileId: string;
  topics: PrepTopic[];
  questionsFor: (topicId: string) => number;
  onPractise: (topicId: string) => void;
}) {
  const update = useUpdateTopic(profileId);
  const { toast } = useToast();
  const first = topics.find((t) => t.status !== 'done')?.id;

  return (
    <div className="prep-cards">
      {topics.map((t) => {
        // While it saves, show what was asked for.
        const changing = update.isPending && update.variables?.topicId === t.id;
        const done = changing ? update.variables!.status === 'done' : t.status === 'done';
        const count = questionsFor(t.id);
        return (
          <article key={t.id} className="prep-card" data-lit={!done || undefined}>
            <div>
              <h3>{t.name}</h3>
              <p className="cp-soft mt-1.5">
                {t.id === first && !done ? 'Start here. ' : ''}
                {count > 0 ? `${count} ${count === 1 ? 'question' : 'questions'}` : 'No questions yet'}
              </p>
            </div>
            <div className="prep-card-foot">
              <button
                type="button"
                className="cp-btn"
                data-kind={done ? undefined : 'blue'}
                data-size="small"
                aria-label={`${done ? 'Look again at' : 'Practise'} ${t.name}`}
                onClick={() => onPractise(t.id)}
              >
                {done ? 'Look again' : 'Practise'}
              </button>
              <label className="prep-done cp-soft">
                Done
                <input
                  type="checkbox"
                  checked={done}
                  aria-label={`${t.name} done`}
                  onChange={() =>
                    update.mutate(
                      { topicId: t.id, status: done ? 'pending' : 'done' },
                      { onError: () => toast('We couldn’t save that. Please try again.', 'error') }
                    )
                  }
                />
              </label>
            </div>
          </article>
        );
      })}
    </div>
  );
}
