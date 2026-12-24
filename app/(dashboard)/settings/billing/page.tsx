'use client';

import { CurrentPlanCard } from '@/components/billing/CurrentPlanCard';
import { PastDueBanner } from '@/components/billing/PastDueBanner';
import { PaymentHistory } from '@/components/billing/PaymentHistory';
import { PromoCodeCard } from '@/components/billing/PromoCodeCard';
import { UpgradePlans } from '@/components/billing/UpgradePlans';
import { useBillingSubscription } from '@/hooks/useBillingSubscription';
import { useSubscription } from '@/hooks/useSubscription';

export default function BillingPage() {
  const { billedTier } = useSubscription();
  const { data: billing, isError, refetch } = useBillingSubscription();
  const premium = (billing?.tier ?? billedTier) === 'pro';

  return (
    <>
      {billing?.status === 'past_due' ? <PastDueBanner canManageBilling={billing.canManageBilling} /> : null}
      {isError ? (
        <div className="cp-empty">
          <p className="cp-h2">We couldn’t load your plan.</p>
          <button type="button" className="cp-btn" data-kind="blue" onClick={() => void refetch()}>
            Try again
          </button>
        </div>
      ) : !billing ? (
        <div className="cp-wait h-48" role="status" aria-label="Loading" />
      ) : premium ? (
        <CurrentPlanCard billing={billing} />
      ) : (
        <>
          <section className="cp-panel">
            <h2 className="cp-h2">You’re on Free</h2>
            <p className="cp-soft mt-1">Go Premium for downloads, interview prep and more credits.</p>
          </section>
          <UpgradePlans allowCheckout />
        </>
      )}
      <PromoCodeCard />
      <PaymentHistory />
    </>
  );
}
