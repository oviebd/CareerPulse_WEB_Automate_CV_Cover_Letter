'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/components/ui/toast';
import { invalidateCreditQueries } from '@/hooks/useCredits';
import { refreshCareerPulseSession } from '@/lib/auth/refresh-session';
import { plainCredits } from '@/lib/plain-usage';
import type { PromoResultType } from '@/lib/promo/resolvePromoResultType';
import { useAuthStore } from '@/stores/useAuthStore';

type PromoApplyResponse = {
  ok?: boolean;
  error?: string;
  code?: string;
  tier?: 'pro' | null;
  bonusCredits?: number;
  resultType?: PromoResultType;
  expiresAt?: string | null;
};

export function PromoCodeCard() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  async function apply() {
    if (!code.trim()) {
      setProblem('Enter a code first.');
      return;
    }
    setBusy(true);
    setProblem('');
    try {
      const res = await fetch('/api/promo/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code.trim() }),
      });
      const j = (await res.json()) as PromoApplyResponse;
      if (!res.ok || !j.ok) {
        setProblem(j.error ?? 'That code doesn’t work.');
        return;
      }
      const { profile, setProfile } = useAuthStore.getState();
      if (profile) {
        setProfile({
          ...profile,
          promo_code_used: j.code ?? code.trim(),
          ...(j.tier === 'pro'
            ? {
                subscription_tier: 'pro' as const,
                subscription_status: 'active' as const,
                subscription_expires_at: j.expiresAt ?? null,
              }
            : {}),
        });
      }
      const extra = `${plainCredits(j.bonusCredits ?? 0)} credits added.`;
      toast(
        j.resultType === 'credits' ? extra : j.resultType === 'both' ? `Premium is on, and ${extra}` : 'Premium is on. Enjoy!',
        'success'
      );
      setCode('');
      if (j.resultType === 'credits' || j.resultType === 'both') void invalidateCreditQueries(queryClient);
      await refreshCareerPulseSession();
      await queryClient.invalidateQueries({ queryKey: ['billing-subscription'] });
    } catch {
      setProblem('We couldn’t check that code. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="cp-panel">
      <h2 className="cp-h2">Promo code</h2>
      <form
        className="mt-4 flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void apply();
        }}
      >
        <input
          className="cp-field !w-auto flex-[1_1_220px]"
          aria-label="Promo code"
          aria-invalid={Boolean(problem) || undefined}
          placeholder="Enter promo code"
          autoComplete="off"
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setProblem('');
          }}
        />
        <button type="submit" className="cp-btn" data-kind="dark" disabled={busy}>
          {busy ? 'Checking…' : 'Apply'}
        </button>
      </form>
      {problem ? (
        <p role="alert" className="cp-bad ml-1 mt-2.5">
          {problem}
        </p>
      ) : null}
    </section>
  );
}
