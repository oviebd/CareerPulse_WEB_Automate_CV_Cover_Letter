'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Seg, Tick } from '@/components/app/parts';
import { CheckoutButton } from '@/components/billing/CheckoutButton';
import type { BillingInterval } from '@/lib/paddle/plans';
import { PRICING } from '@/types';
import '@/components/marketing/site.css';

const PREMIUM = [
  'Everything in Free',
  '700 AI credits every month',
  'Download as PDF and Word',
  'Interview prep and mock interviews',
  'One-tap fixes for your score',
];

const YEARLY_SAVING = Math.floor(
  100 - (PRICING.pro_yearly.amount / (PRICING.pro_monthly.amount * 12)) * 100
);

export function TermPicker({
  value,
  onChange,
}: {
  value: BillingInterval;
  onChange: (value: BillingInterval) => void;
}) {
  return (
    <Seg
      label="How you pay"
      options={[
        ['monthly', 'Monthly'],
        ['yearly', `Yearly, save ${YEARLY_SAVING}%`],
      ]}
      value={value}
      onChange={onChange}
    />
  );
}

export function PremiumPlan({
  term,
  allowCheckout,
}: {
  term: BillingInterval;
  allowCheckout: boolean;
}) {
  const yearly = term === 'yearly';
  const monthly = yearly ? PRICING.pro_yearly.amount / 12 : PRICING.pro_monthly.amount;
  return (
    <section className="plan" data-tone="dark">
      <h2>Premium</h2>
      <p className="plan-price">${monthly.toFixed(2)}</p>
      <p>{yearly ? `a month, paid as $${PRICING.pro_yearly.amount} a year` : 'a month'}</p>
      <ul className="cp-ticks">
        {PREMIUM.map((text) => (
          <li key={text}>
            <Tick />
            {text}
          </li>
        ))}
      </ul>
      {allowCheckout ? (
        <CheckoutButton interval={term} label="Get Premium" />
      ) : (
        <Link href="/register?returnTo=%2Fpricing" className="cp-btn" data-kind="white" data-full>
          Get Premium
        </Link>
      )}
    </section>
  );
}

/** The Premium offer with its monthly and yearly prices. */
export function UpgradePlans({ allowCheckout }: { allowCheckout: boolean }) {
  const [term, setTerm] = useState<BillingInterval>('yearly');
  return (
    <div className="space-y-4">
      <TermPicker value={term} onChange={setTerm} />
      <PremiumPlan term={term} allowCheckout={allowCheckout} />
    </div>
  );
}
