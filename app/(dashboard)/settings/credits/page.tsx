'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Ring } from '@/components/app/parts';
import { ActionPacksCard } from '@/components/billing/ActionPacksCard';
import { LearnCreditsCard } from '@/components/billing/LearnCreditsCard';
import { useBillingSubscription } from '@/hooks/useBillingSubscription';
import { useCredits } from '@/hooks/useCredits';
import { apiFetch } from '@/lib/api-fetch';
import { longDate, plainCredits, usageName } from '@/lib/plain-usage';
import type { CreditTransaction, CreditTransactionType } from '@/types';

const MONTHLY_CREDITS = 700;

/** Holds are put back within seconds, so they'd only confuse. */
const HIDDEN: CreditTransactionType[] = ['reservation', 'reservation_release', 'refund'];

const GIFTS: Partial<Record<CreditTransactionType, string>> = {
  initial_grant: 'Welcome credits',
  admin_grant: 'A gift from us',
  admin_adjust: 'Changed by our team',
  promo_grant: 'Promo code',
  subscription_grant: 'Monthly credits',
  credit_purchase: 'Credits you bought',
};

function when(iso: string): string {
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86_400_000);
  return days === 0 ? 'Today' : days === 1 ? 'Yesterday' : longDate(iso);
}

export default function CreditsSettingsPage() {
  const { data: credits } = useCredits();
  const { data: billing } = useBillingSubscription();
  const history = useQuery({
    queryKey: ['user-credit-transactions'],
    queryFn: () => apiFetch<{ transactions: CreditTransaction[] }>('/api/user/credits/transactions?limit=60'),
  });
  const rows = (history.data?.transactions ?? []).filter((t) => !HIDDEN.includes(t.type)).slice(0, 30);

  const balance = credits?.balance ?? 0;
  const subscribed = billing?.source === 'paddle' && billing.tier === 'pro' && !billing.cancelAtPeriodEnd;
  const next = billing?.billingInterval === 'monthly' ? longDate(billing.currentPeriodEnd) : '';

  return (
    <>
      {credits ? (
        <section className="cp-panel flex flex-wrap items-center gap-7">
          <Ring
            value={(balance / Math.max(MONTHLY_CREDITS, balance)) * 100}
            size={150}
            text={plainCredits(balance)}
            label={`${plainCredits(balance)} credits`}
          />
          <div className="flex-[1_1_280px]">
            <h2 className="text-[34px] font-semibold leading-tight tracking-[-0.032em]">
              {plainCredits(balance)} {balance === 1 ? 'credit' : 'credits'} left.
            </h2>
            <p className="cp-soft mt-1.5 max-w-[42ch]">
              {subscribed
                ? `You get ${MONTHLY_CREDITS} each month.${next ? ` The next ${MONTHLY_CREDITS} arrive on ${next}.` : ''} `
                : ''}
              Credits pay for anything the AI writes.
              {billing?.tier === 'free' ? (
                <>
                  {' '}
                  <Link href="/settings/billing" className="cp-link">
                    Get {MONTHLY_CREDITS} a month with Premium
                  </Link>
                </>
              ) : null}
            </p>
          </div>
        </section>
      ) : (
        <div className="cp-wait h-52" role="status" aria-label="Loading" />
      )}
      <ActionPacksCard />
      <LearnCreditsCard />
      <section className="px-2 pt-5">
        <h2 className="cp-h2 mb-4">Where they went</h2>
        {history.isError ? (
          <p className="cp-soft">We couldn’t load this list. Please try again later.</p>
        ) : !history.data ? (
          <div className="cp-wait h-24" />
        ) : rows.length === 0 ? (
          <p className="cp-soft">Nothing used yet.</p>
        ) : (
          <div className="cp-table-wrap" tabIndex={0} role="region" aria-label="Credit use">
            <table className="cp-table" style={{ minWidth: 300 }}>
              <thead>
                <tr>
                  <th scope="col">What</th>
                  <th scope="col">When</th>
                  <th scope="col" data-end>
                    Credits
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <tr key={t.id}>
                    <th scope="row">{GIFTS[t.type] ?? usageName(t.description)}</th>
                    <td>{when(t.created_at)}</td>
                    <td data-end className={t.amount > 0 ? 'cp-good' : undefined}>
                      {t.amount > 0 ? '+' : '−'}
                      {plainCredits(Math.abs(t.amount))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
