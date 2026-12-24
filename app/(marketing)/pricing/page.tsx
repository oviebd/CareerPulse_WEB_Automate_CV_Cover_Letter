'use client';

import Link from 'next/link';
import { useState } from 'react';
import { PageTitle, Tick } from '@/components/app/parts';
import { PremiumPlan, TermPicker } from '@/components/billing/UpgradePlans';
import type { BillingInterval } from '@/lib/paddle/plans';
import { useAuthStore } from '@/stores/useAuthStore';

const FREE = [
  'Write and edit your CVs',
  'Track every application',
  'See your score for a job',
  '50 AI credits to try',
];

const COMPARE = [
  ['CVs and cover letters', 'Yes', 'Yes'],
  ['Application tracker', 'Yes', 'Yes'],
  ['Score for each job', 'Yes', 'Yes'],
  ['AI credits', '50 to start', '700 a month'],
  ['Fix my score for me', 'No', 'Yes'],
  ['PDF and Word downloads', 'No', 'Yes'],
  ['Interview prep', 'No', 'Yes'],
];

export default function PricingPage() {
  const user = useAuthStore((s) => s.user);
  const initialized = useAuthStore((s) => s.initialized);
  const [term, setTerm] = useState<BillingInterval>('yearly');
  const signedIn = initialized && Boolean(user);

  return (
    <main className="site-wrap w-full max-w-[1064px] pb-24 pt-14 md:pt-[88px]">
      <PageTitle size="huge" soft="Upgrade when you need it." className="!justify-center text-center">
        Start free.
      </PageTitle>
      <div className="mt-8 flex justify-center">
        <TermPicker value={term} onChange={setTerm} />
      </div>

      <div className="plans cp-rise mt-10" style={{ animationDelay: '.1s' }}>
        <section className="plan">
          <h2>Free</h2>
          <p className="plan-price">$0</p>
          <p>For as long as you like</p>
          <ul className="cp-ticks">
            {FREE.map((text) => (
              <li key={text}>
                <Tick />
                {text}
              </li>
            ))}
          </ul>
          <Link href={signedIn ? '/dashboard' : '/register'} className="cp-btn" data-kind="card" data-full>
            {signedIn ? 'Go to Home' : 'Start free'}
          </Link>
        </section>
        <PremiumPlan term={term} allowCheckout={signedIn} />
      </div>
      <p className="cp-small mt-6 text-center">
        Prices in US dollars. Payments by Paddle. Need more credits? Add 300 for $5 or 650 for $10.
      </p>

      <section className="mt-24">
        <h2 className="cp-title mb-6" data-size="small">
          Compare the two
        </h2>
        <table className="plan-table">
          <thead>
            <tr>
              <th scope="col" className="cp-small">
                What you get
              </th>
              <th scope="col">Free</th>
              <th scope="col">Premium</th>
            </tr>
          </thead>
          <tbody>
            {COMPARE.map(([what, free, premium]) => (
              <tr key={what}>
                <th scope="row">{what}</th>
                <td className={free === 'No' ? 'text-[var(--cp-ink-3)]' : undefined}>{free}</td>
                <td>{premium}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}
