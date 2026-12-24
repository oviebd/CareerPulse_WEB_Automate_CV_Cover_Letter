'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { Chevron } from '@/components/app/parts';
import { useCreateBlankCv } from '@/hooks/useCreateBlankCv';
import { useFinishOnboarding } from '@/hooks/useFinishOnboarding';
import { useAuthStore } from '@/stores/useAuthStore';

/** The first screen after signing up. */
export default function WelcomePage() {
  const router = useRouter();
  const initialized = useAuthStore((s) => s.initialized);
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const finish = useFinishOnboarding();
  const { createCv, creating } = useCreateBlankCv();
  const leaving = useRef(false);

  useEffect(() => {
    if (!initialized || leaving.current) return;
    if (!user) router.replace('/login');
    else if (profile?.is_onboarded) router.replace('/dashboard');
  }, [initialized, user, profile, router]);

  const leave = () => {
    leaving.current = true;
    void finish();
  };

  if (!initialized || !profile || (profile.is_onboarded && !leaving.current)) {
    return <span className="cp-spin" role="status" aria-label="Loading" />;
  }

  const name = profile.full_name?.trim().split(/\s+/)[0];

  return (
    <div className="w-[min(860px,100%)] text-center">
      <h1 className="cp-title cp-rise" data-size="huge">
        {name ? `Hello, ${name}.` : 'Hello.'}
        <span>Do you have a CV?</span>
      </h1>
      <div className="door-choices cp-rise" style={{ animationDelay: '.15s' }}>
        <Link href="/cv/upload" className="door-choice" data-tone="blue" onClick={leave}>
          <Chevron size={24} />
          <span>
            <b>Yes, I’ll upload it</b>
            <small>PDF or Word. We’ll do the typing.</small>
          </span>
        </Link>
        <button
          type="button"
          className="door-choice"
          disabled={creating}
          onClick={() => {
            leave();
            void createCv();
          }}
        >
          <Chevron size={24} />
          <span>
            <b>{creating ? 'Opening the editor…' : 'No, let’s write one'}</b>
            <small>We’ll take it one section at a time.</small>
          </span>
        </button>
      </div>
      <Link href="/dashboard" className="cp-btn mt-6" data-kind="plain" onClick={leave}>
        Skip for now
      </Link>
    </div>
  );
}
