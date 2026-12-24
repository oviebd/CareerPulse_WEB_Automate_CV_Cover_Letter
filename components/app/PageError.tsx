'use client';

import Link from 'next/link';
import { useEffect } from 'react';

/** Shown in place of a page that broke. */
export function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="cp-empty" role="alert">
      <h1 className="cp-h2">Something went wrong.</h1>
      <p className="cp-soft">It’s our fault, not yours. Your saved work is safe.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" className="cp-btn" data-kind="blue" onClick={reset}>
          Try again
        </button>
        <Link href="/dashboard" className="cp-btn">
          Go home
        </Link>
      </div>
    </div>
  );
}
