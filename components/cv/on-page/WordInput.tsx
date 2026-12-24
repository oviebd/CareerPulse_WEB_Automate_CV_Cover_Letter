'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * A line of text that is saved a moment after typing. Its `word` can also change
 * from outside, for example by typing on the page, unless someone is typing here.
 */
export function WordInput({
  label,
  word,
  placeholder,
  type = 'text',
  error,
  onChange,
  onEnter,
}: {
  label: string;
  word: string;
  placeholder?: string;
  type?: 'text' | 'url';
  /** Shown when `onChange` returned false. */
  error?: string;
  /** Returns false when the text can't be used. */
  onChange: (word: string) => boolean | void;
  onEnter?: () => void;
}) {
  const [value, setValue] = useState(word);
  const [wrong, setWrong] = useState(false);
  const waiting = useRef(0);
  const focused = useRef(false);
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };

  useEffect(() => {
    if (!focused.current) setValue(word);
  }, [word]);

  const save = () => {
    if (!waiting.current) return;
    window.clearTimeout(waiting.current);
    waiting.current = 0;
    setWrong(latest.current.onChange(latest.current.value) === false);
  };
  // The box can close while the last letters still wait.
  useEffect(
    () => () => {
      if (!waiting.current) return;
      window.clearTimeout(waiting.current);
      latest.current.onChange(latest.current.value);
    },
    []
  );

  return (
    <label className="pe-word">
      <span>{label}</span>
      <input
        className="pe-input"
        value={value}
        placeholder={placeholder}
        aria-invalid={wrong || undefined}
        {...(type === 'url'
          ? { inputMode: 'url' as const, autoCapitalize: 'none', spellCheck: false }
          : {})}
        onFocus={() => {
          focused.current = true;
        }}
        onBlur={() => {
          focused.current = false;
          save();
        }}
        onChange={(e) => {
          setValue(e.target.value);
          setWrong(false);
          window.clearTimeout(waiting.current);
          waiting.current = window.setTimeout(save, 600);
        }}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          save();
          onEnter?.();
        }}
      />
      {wrong && error ? (
        <span className="pe-error" role="alert">
          {error}
        </span>
      ) : null}
    </label>
  );
}
