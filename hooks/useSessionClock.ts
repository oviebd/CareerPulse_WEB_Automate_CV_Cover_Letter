'use client';

import { useEffect, useRef, useState } from 'react';

/** Seconds left in a mock interview. Calls `onTimeUp` once, when they run out. */
export function useSessionClock({
  minutes,
  elapsed,
  startedAt,
  running,
  onTimeUp,
}: {
  minutes: number;
  /** Seconds used before `startedAt`. */
  elapsed: number;
  startedAt: string | null;
  running: boolean;
  onTimeUp: () => void;
}): number {
  const [now, setNow] = useState(() => Date.now());
  const fired = useRef(false);
  const timeUp = useRef(onTimeUp);
  timeUp.current = onTimeUp;

  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);

  const live = running && startedAt ? Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000)) : 0;
  const left = Math.max(0, minutes * 60 - elapsed - live);

  useEffect(() => {
    if (!running || left > 0 || fired.current) return;
    fired.current = true;
    timeUp.current();
  }, [left, running]);

  return left;
}

export function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
