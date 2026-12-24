'use client';

import { signIn } from 'next-auth/react';
import { useState } from 'react';

export function GoogleButton({ next, disabled }: { next: string; disabled?: boolean }) {
  const [going, setGoing] = useState(false);
  return (
    <>
      <button
        type="button"
        className="cp-btn"
        data-kind="dark"
        data-full
        disabled={disabled || going}
        onClick={() => {
          setGoing(true);
          void signIn('google', { callbackUrl: next }).finally(() => setGoing(false));
        }}
      >
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
          <path d="M17.5 10.2H10.4M17.5 10.2A7.5 7.5 0 1 1 15.2 4.8" />
        </svg>
        {going ? 'Opening Google…' : 'Continue with Google'}
      </button>
      <p className="cp-small">or</p>
    </>
  );
}
