'use client';

import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useFinishOnboarding } from '@/hooks/useFinishOnboarding';
import { useAuthStore } from '@/stores/useAuthStore';
import type { CVProfile } from '@/types';

/**
 * New people are welcomed on /welcome, and Home asks for a CV. This only notes
 * that someone who already has a CV doesn't need welcoming.
 */
export function OnboardingGate({ children }: { children: React.ReactNode }) {
  const userId = useAuthStore((s) => s.user?.id);
  const needsWelcome = useAuthStore((s) => !!s.profile && !s.profile.is_onboarded);
  const finish = useFinishOnboarding();

  const { data: cvs } = useQuery({
    queryKey: ['all-cvs', userId],
    enabled: !!userId && needsWelcome,
    queryFn: async (): Promise<CVProfile[]> => {
      const res = await fetch('/api/cvs');
      if (!res.ok) throw new Error('Failed to load CVs');
      return res.json() as Promise<CVProfile[]>;
    },
    staleTime: 30_000,
  });
  const hasCv = (cvs?.length ?? 0) > 0;

  useEffect(() => {
    if (needsWelcome && hasCv) void finish();
  }, [needsWelcome, hasCv, finish]);

  return <>{children}</>;
}
