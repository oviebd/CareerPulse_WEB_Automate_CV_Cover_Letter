import { Suspense } from 'react';
import CallbackClient from './callback-client';

export default function CallbackPage() {
  return (
    <Suspense
      fallback={
        <p className="cp-h2" role="status">
          Signing you in…
        </p>
      }
    >
      <CallbackClient />
    </Suspense>
  );
}
