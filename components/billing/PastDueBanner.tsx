'use client';

import { useBillingPortal } from '@/hooks/useBillingPortal';

export function PastDueBanner({ canManageBilling }: { canManageBilling: boolean }) {
  const portal = useBillingPortal();
  return (
    <section className="cp-problem cp-split !rounded-[32px] !p-8" role="alert">
      <div>
        <h2 className="cp-h2">Your last payment didn’t go through.</h2>
        <p className="mt-1">Update your card to keep Premium.</p>
      </div>
      {canManageBilling ? (
        <button type="button" className="cp-btn" data-kind="white" disabled={portal.opening} onClick={portal.open}>
          {portal.opening ? 'Opening…' : 'Update card'}
        </button>
      ) : null}
    </section>
  );
}
