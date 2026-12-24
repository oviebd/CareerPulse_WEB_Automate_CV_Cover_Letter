'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { signOutAndGoHome } from '@/lib/sign-out-client';
import { useAuthStore } from '@/stores/useAuthStore';

/**
 * Client-side layout guard for the dashboard group.
 *
 * When the client cannot restore app user state, clear the session cookie and
 * send visitors to the marketing home.
 */
export function AuthGuard({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const initialized = useAuthStore((s) => s.initialized);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!initialized || user) return;

    useAuthStore.getState().reset();
    queryClient.clear();
    signOutAndGoHome();
  }, [initialized, user, queryClient]);

  if (!initialized) {
    return (
      <div className="min-h-screen bg-white [[data-theme=dark]_&]:bg-[#0f1115]" aria-busy>
        <div className="mx-auto flex h-[60px] max-w-[1160px] items-center justify-between px-5 md:px-8">
          <div className="h-6 w-32 animate-pulse rounded-lg bg-black/5 [[data-theme=dark]_&]:bg-white/10" />
          <div className="h-11 w-11 animate-pulse rounded-full bg-black/5 [[data-theme=dark]_&]:bg-white/10" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-background)]">
        <p className="text-sm text-[var(--color-text-secondary)]">Redirecting…</p>
      </div>
    );
  }

  return <>{children}</>;
}
