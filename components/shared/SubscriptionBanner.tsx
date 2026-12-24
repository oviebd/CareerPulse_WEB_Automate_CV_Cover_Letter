'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSubscription } from '@/hooks/useSubscription';
import { longDate } from '@/lib/plain-usage';

/** A line above every page when Premium is about to stop. */
export function SubscriptionBanner() {
  const { status, expiresAt } = useSubscription();
  const pathname = usePathname();
  // The plan page says it already.
  if ((status !== 'past_due' && status !== 'cancelled') || pathname === '/settings/billing') return null;
  const until = longDate(expiresAt);
  const over = expiresAt ? new Date(expiresAt) < new Date() : false;
  if (status === 'cancelled' && over) return null;
  return (
    <p className="cp-problem relative z-20 !rounded-none !px-4 !py-2.5 text-center text-[15px]">
      {status === 'past_due' ? 'Your last payment didn’t go through.' : until ? `Your Premium ends on ${until}.` : 'Your Premium is ending.'}{' '}
      <Link href="/settings/billing" className="font-semibold underline underline-offset-2">
        {status === 'past_due' ? 'Fix it' : 'See your plan'}
      </Link>
    </p>
  );
}
