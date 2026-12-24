'use client';

import { useCallback, useRef } from 'react';
import { apiFetch } from '@/lib/api-fetch';
import { useAuthStore } from '@/stores/useAuthStore';

/** Notes that this person has been welcomed, so we don't do it twice. */
export function useFinishOnboarding() {
  const started = useRef(false);

  return useCallback(async () => {
    const { profile, setProfile } = useAuthStore.getState();
    if (!profile || profile.is_onboarded || started.current) return;
    started.current = true;
    try {
      const data = await apiFetch<typeof profile>('/api/account/onboarding', { method: 'PATCH' });
      setProfile({ ...profile, ...data, is_onboarded: true });
    } catch {
      started.current = false;
    }
  }, []);
}
