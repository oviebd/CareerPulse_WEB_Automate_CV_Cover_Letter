'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Keeps something on screen a little longer after it is gone, so that it can be
 * animated away. `value` is null when there is nothing to show.
 */
export function usePresence<T>(value: T | null, ms = 150): { value: T | null; closing: boolean } {
  const last = useRef<T | null>(value);
  const [, setGone] = useState(0);
  if (value !== null) last.current = value;
  useEffect(() => {
    if (value !== null || last.current === null) return;
    const timer = window.setTimeout(() => {
      last.current = null;
      setGone((n) => n + 1);
    }, ms);
    return () => window.clearTimeout(timer);
  }, [value, ms]);
  return { value: last.current, closing: value === null };
}
