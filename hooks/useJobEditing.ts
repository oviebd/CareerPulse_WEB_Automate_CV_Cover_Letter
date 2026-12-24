'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { Job } from '@/types/database';

const WAIT = 700;

/** Saves changes to a job a moment after typing stops. Quick edits to several fields go together. */
export function useJobEditing(jobId: string) {
  const queryClient = useQueryClient();
  const waiting = useRef<Partial<Job>>({});
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const [state, setState] = useState<'saved' | 'saving' | 'failed'>('saved');

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    const patch = waiting.current;
    if (Object.keys(patch).length === 0) return;
    waiting.current = {};
    try {
      const res = await fetch(`/api/jobs/${jobId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
        keepalive: true,
      });
      if (!res.ok) throw new Error();
      if (Object.keys(waiting.current).length === 0) setState('saved');
      void queryClient.invalidateQueries({ queryKey: ['job-applications'] });
    } catch {
      waiting.current = { ...patch, ...waiting.current };
      setState('failed');
    }
  }, [jobId, queryClient]);

  const edit = useCallback(
    (patch: Partial<Job>) => {
      waiting.current = { ...waiting.current, ...patch };
      setState('saving');
      queryClient.setQueryData<Job | null>(['job-detail', jobId], (job) => (job ? { ...job, ...patch } : job));
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), WAIT);
    },
    [flush, jobId, queryClient]
  );

  useEffect(() => {
    const now = () => void flush();
    window.addEventListener('pagehide', now);
    return () => {
      window.removeEventListener('pagehide', now);
      now();
    };
  }, [flush]);

  return { edit, retry: flush, state };
}
