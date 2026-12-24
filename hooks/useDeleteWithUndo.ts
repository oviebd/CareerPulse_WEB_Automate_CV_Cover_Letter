'use client';

import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { create } from 'zustand';
import { useToast } from '@/components/ui/toast';

/** A little longer than the message with Undo stays on screen. */
const WAIT = 7500;

/** Things that were deleted a moment ago and can still come back. */
const useLeaving = create<{ urls: string[] }>(() => ({ urls: [] }));
const timers = new Map<string, () => void>();

function forget(url: string) {
  useLeaving.setState((s) => ({ urls: s.urls.filter((u) => u !== url) }));
}

if (typeof window !== 'undefined') {
  // Closing the tab counts as "yes, delete it".
  window.addEventListener('pagehide', () => timers.forEach((now) => now()));
}

/** Deletes something by its API address, a few seconds later, so Undo is instant. */
export function useDeleteWithUndo(queryKeys: string[]) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const leaving = useLeaving((s) => s.urls);

  const remove = useCallback(
    (url: string, message: string) => {
      const run = async () => {
        clearTimeout(timer);
        if (!timers.delete(url)) return;
        try {
          const res = await fetch(url, { method: 'DELETE', keepalive: true });
          if (!res.ok) throw new Error();
        } catch {
          toast('We couldn’t delete that. Please try again.', 'error');
        }
        await Promise.all(queryKeys.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
        forget(url);
      };
      const timer = setTimeout(() => void run(), WAIT);
      timers.set(url, () => void run());
      useLeaving.setState((s) => ({ urls: [...s.urls, url] }));
      toast(message, 'success', {
        label: 'Undo',
        onClick: () => {
          clearTimeout(timer);
          if (timers.delete(url)) forget(url);
        },
      });
    },
    // The keys are written in place, so their contents are what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [toast, queryClient, queryKeys.join()]
  );

  return { remove, isLeaving: (url: string) => leaving.includes(url) };
}
