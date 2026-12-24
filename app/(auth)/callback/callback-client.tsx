'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';

/**
 * For OAuth redirects that land on `/callback` instead of `/api/auth/callback/google`.
 */
export default function CallbackClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const code = searchParams.get('code');
    if (code) {
      const qs = searchParams.toString();
      const origin =
        typeof window !== 'undefined'
          ? window.location.origin
          : (process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000').replace(
              /\/$/,
              ''
            );
      window.location.replace(`${origin}/api/auth/callback?${qs}`);
      return;
    }
    router.replace('/login?error=missing_code');
  }, [router, searchParams]);

  return (
    <p className="cp-h2" role="status">
      Signing you in…
    </p>
  );
}
