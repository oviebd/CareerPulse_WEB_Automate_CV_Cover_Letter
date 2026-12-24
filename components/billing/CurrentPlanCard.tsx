'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useBillingPortal } from '@/hooks/useBillingPortal';
import { apiFetch } from '@/lib/api-fetch';
import { refreshCareerPulseSession } from '@/lib/auth/refresh-session';
import type { BillingSubscriptionDto } from '@/lib/paddle/types';
import { longDate } from '@/lib/plain-usage';
import { PRICING } from '@/types';

const MONTHLY = PRICING.pro_monthly.amount;
const YEARLY = PRICING.pro_yearly.amount;

/** The Premium plan: what it costs, when it ends, and how to change it. */
export function CurrentPlanCard({ billing }: { billing: BillingSubscriptionDto }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const portal = useBillingPortal();
  const [asking, setAsking] = useState<'cancel' | 'yearly' | 'monthly' | null>(null);
  const [busy, setBusy] = useState(false);

  const end = longDate(billing.currentPeriodEnd);
  const ending = billing.cancelAtPeriodEnd || billing.status === 'cancelled';
  const other = billing.billingInterval === 'yearly' ? 'monthly' : 'yearly';
  const paid = billing.source === 'paddle';

  async function refresh() {
    await refreshCareerPulseSession();
    await queryClient.invalidateQueries({ queryKey: ['billing-subscription'] });
    await queryClient.invalidateQueries({ queryKey: ['payments'] });
  }

  async function cancel() {
    setBusy(true);
    try {
      const result = await apiFetch<{ mode: string }>('/api/billing/cancel', { method: 'POST' });
      await refresh();
      toast(
        result.mode === 'period_end' ? 'Plan cancelled. You keep Premium until it ends.' : 'Plan cancelled. You’re on Free now.',
        'info'
      );
    } catch {
      toast('We couldn’t cancel your plan. Please try again.', 'error');
    } finally {
      setAsking(null);
      setBusy(false);
    }
  }

  async function change(interval: 'monthly' | 'yearly') {
    setBusy(true);
    try {
      await apiFetch('/api/billing/change-plan', {
        method: 'POST',
        body: JSON.stringify({ plan: 'pro', billingInterval: interval }),
      });
      await refresh();
      toast(`Done. You’ll pay ${interval} from now on.`, 'success');
    } catch {
      toast('We couldn’t change your plan. Please try again.', 'error');
    } finally {
      setAsking(null);
      setBusy(false);
    }
  }

  return (
    <>
      <section className="cp-panel cp-split !items-end" data-tone="dark">
        <div>
          <h2 className="text-[clamp(32px,4vw,46px)] font-semibold leading-[1.05] tracking-[-0.04em]">
            Premium.
            <span className="block text-[#9ba1ad]">
              {ending
                ? end
                  ? `Ends on ${end}.`
                  : 'Ending soon.'
                : billing.billingInterval
                  ? billing.billingInterval === 'yearly'
                    ? `$${YEARLY} a year.`
                    : `$${MONTHLY} a month.`
                  : end
                    ? `Yours until ${end}.`
                    : 'It’s all yours.'}
            </span>
          </h2>
          {!ending && billing.billingInterval && end ? <p className="cp-soft mt-3">Next payment on {end}</p> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {billing.canManageBilling ? (
            <button type="button" className="cp-btn" data-kind="white" disabled={portal.opening} onClick={portal.open}>
              {portal.opening ? 'Opening…' : 'Card and invoices'}
            </button>
          ) : null}
          {ending || billing.status === 'inactive' ? null : (
            <button type="button" className="cp-btn !bg-[#2a2d35] !text-white" onClick={() => setAsking('cancel')}>
              Cancel plan
            </button>
          )}
        </div>
      </section>

      {billing.canChangePlan && !ending ? (
        <section className="cp-panel cp-split" data-tone={other === 'yearly' ? 'azure' : undefined}>
          <div>
            <h2 className="cp-h2">
              {other === 'yearly' ? `Pay yearly, save $${(MONTHLY * 12 - YEARLY).toFixed(2)}` : 'Rather pay monthly?'}
            </h2>
            <p className="cp-soft mt-1">
              {other === 'yearly'
                ? `$${YEARLY} a year instead of $${MONTHLY} a month.`
                : `$${MONTHLY} a month instead of $${YEARLY} a year.`}
            </p>
          </div>
          <button
            type="button"
            className="cp-btn"
            data-kind={other === 'yearly' ? 'blue' : 'card'}
            onClick={() => setAsking(other)}
          >
            Switch to {other}
          </button>
        </section>
      ) : null}

      <Modal isOpen={asking === 'cancel'} onClose={() => setAsking(null)} title="Cancel Premium?">
        <p className="cp-soft">
          {paid
            ? `You keep it until ${end || 'the end of the time you’ve paid for'}. We won’t charge you again. Your documents stay yours.`
            : 'You’ll move to Free straight away. Your documents stay yours.'}
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <button type="button" className="cp-btn" data-kind="dark" disabled={busy} onClick={() => setAsking(null)}>
            Keep Premium
          </button>
          <button type="button" className="cp-btn" disabled={busy} onClick={() => void cancel()}>
            {busy ? 'Cancelling…' : 'Cancel plan'}
          </button>
        </div>
      </Modal>
      <Modal
        isOpen={asking === 'yearly' || asking === 'monthly'}
        onClose={() => setAsking(null)}
        title={`Switch to ${other}?`}
      >
        <p className="cp-soft">
          You’ll pay {other === 'yearly' ? `$${YEARLY} a year` : `$${MONTHLY} a month`}, starting today. We take off what’s left of the
          time you’ve already paid for.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <button type="button" className="cp-btn" data-kind="blue" disabled={busy} onClick={() => void change(other)}>
            {busy ? 'Switching…' : `Switch to ${other}`}
          </button>
          <button type="button" className="cp-btn" disabled={busy} onClick={() => setAsking(null)}>
            Not now
          </button>
        </div>
      </Modal>
    </>
  );
}
