'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import { WordInput } from '@/components/cv/on-page/WordInput';
import type { PageChoice } from '@/lib/cv-choices';

/** Picks a level or status from a list, below the place it is shown. */
export function ChoiceBox({
  choice,
  word,
  style,
  closing,
  onPick,
  onWord,
  onClose,
}: {
  choice: PageChoice;
  /** The word the CV shows for the current value, when it can be changed. */
  word?: string;
  style?: CSSProperties;
  closing?: boolean;
  onPick: (value: string) => void;
  onWord: (word: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
  }, []);
  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={choice.title}
      className="pe-box pe-choice-box"
      data-closing={closing || undefined}
      style={style}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
    >
      <p className="pe-box-title">{choice.title}</p>
      <div className="pe-pills">
        {choice.options.map((o) => (
          <button
            key={o.value}
            type="button"
            className="pe-pill"
            aria-pressed={o.value === choice.value}
            onClick={() => onPick(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
      {word === undefined ? null : (
        <WordInput key={choice.wordKey} label="Word on the CV" word={word} onChange={onWord} />
      )}
      <button type="button" className="pe-primary" onClick={onClose}>
        Done
      </button>
    </div>
  );
}
