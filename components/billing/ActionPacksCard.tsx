'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-fetch';
import { openPaddleCheckout } from '@/lib/paddle/browser';
import { CREDIT_PACKS, type CreditPackKey } from '@/lib/paddle/packs';
import { useToast } from '@/components/ui/toast';
import {
  fetchCredits,
  invalidateCreditQueries,
  waitForCreditBalance,
} from '@/hooks/useCredits';

const PACK_ORDER: CreditPackKey[] = ['credits5', 'credits10'];

type CheckoutResponse = {
  priceId: string;
  email: string;
  customerId: string | null;
  customData: Record<string, unknown>;
};

export function ActionPacksCard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState<CreditPackKey | null>(null);

  async function buy(pack: CreditPackKey) {
    setLoading(pack);
    try {
      const before = await fetchCredits(queryClient);
      const payload = await apiFetch<CheckoutResponse>('/api/billing/checkout', {
        method: 'POST',
        body: JSON.stringify({ type: 'pack', pack }),
      });
      const result = await openPaddleCheckout({
        priceId: payload.priceId,
        email: payload.email,
        customerId: payload.customerId,
        customData: payload.customData,
      });
      if (result === 'error') {
        toast('The payment didn’t go through. Please try again.', 'error');
        return;
      }

      const minIncrease = CREDIT_PACKS[pack].credits;
      if (result === 'closed') {
        const granted = await waitForCreditBalance(queryClient, before.balance, minIncrease, 3);
        await invalidateCreditQueries(queryClient);
        if (granted) toast('Your credits are here.', 'success');
        return;
      }

      toast('Thank you. Adding your credits…', 'info');
      const granted = await waitForCreditBalance(queryClient, before.balance, minIncrease);
      await invalidateCreditQueries(queryClient);
      if (granted) {
        toast('Your credits are here.', 'success');
      } else {
        toast('Thank you. Your credits will be here in a moment.', 'info');
      }
    } catch {
      toast('We couldn’t open the payment page. Please try again.', 'error');
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {PACK_ORDER.map((key) => {
        const pack = CREDIT_PACKS[key];
        return (
          <section key={key} className="cp-panel" data-tone="azure">
            <h2 className="text-[30px] font-semibold leading-tight tracking-[-0.032em]">{pack.credits} more</h2>
            <p className="cp-soft mb-6 mt-1">One payment of ${pack.priceUsd}</p>
            <button
              type="button"
              className="cp-btn"
              data-kind="card"
              disabled={loading !== null}
              onClick={() => void buy(key)}
            >
              {loading === key ? 'Opening…' : `Buy ${pack.credits}`}
            </button>
          </section>
        );
      })}
    </div>
  );
}
