'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const PAUSE = 700;
const MOST = 100;

/** Undo and redo for a text. Typing without a pause counts as one change. */
export function useTextHistory(value: string, onChange: (value: string) => void, ready: boolean) {
  const past = useRef<string[]>([]);
  const future = useRef<string[]>([]);
  const settled = useRef<string | null>(null);
  const [, redraw] = useState(0);

  const settle = useCallback((now: string) => {
    if (settled.current !== null && settled.current !== now) {
      past.current = [...past.current, settled.current].slice(-MOST);
      future.current = [];
    }
    settled.current = now;
    redraw((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!ready || value === settled.current) return;
    if (settled.current === null) {
      settle(value);
      return;
    }
    const timer = setTimeout(() => settle(value), PAUSE);
    return () => clearTimeout(timer);
  }, [ready, settle, value]);

  const go = (from: typeof past, to: typeof past) => {
    if (settled.current !== null && settled.current !== value) settle(value);
    const next = from.current.pop();
    if (next === undefined) return;
    to.current.push(value);
    settled.current = next;
    onChange(next);
    redraw((n) => n + 1);
  };

  return {
    canUndo: past.current.length > 0 || (settled.current !== null && settled.current !== value),
    canRedo: future.current.length > 0,
    undo: () => go(past, future),
    redo: () => go(future, past),
  };
}
