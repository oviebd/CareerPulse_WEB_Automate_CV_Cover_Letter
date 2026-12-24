'use client';

import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-fetch';
import { longDate } from '@/lib/plain-usage';

type Payment = { id: string; plan: string; amount: number; status: string; created_at: string };

const PLANS: Record<string, string> = {
  pro_monthly: 'Premium monthly',
  pro_yearly: 'Premium yearly',
  credits5: '300 credits',
  credits10: '650 credits',
};

const STATES: Record<string, string> = {
  success: 'Paid',
  pending: 'On its way',
  failed: 'Didn’t go through',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

const planName = (plan: string) => {
  const known = PLANS[plan.replace(/^pack_/, '')];
  const words = plan.replace(/_/g, ' ');
  return known ?? words.charAt(0).toUpperCase() + words.slice(1);
};

export function PaymentHistory() {
  const { data, isError } = useQuery({
    queryKey: ['payments'],
    queryFn: () => apiFetch<Payment[]>('/api/payments'),
    staleTime: 5 * 60 * 1000,
  });

  return (
    <section className="px-2 pt-5">
      <h2 className="cp-h2 mb-4">Payments</h2>
      {isError ? (
        <p className="cp-soft">We couldn’t load your payments. Please try again later.</p>
      ) : !data ? (
        <div className="cp-wait h-24" />
      ) : data.length === 0 ? (
        <p className="cp-soft">You haven’t paid for anything yet.</p>
      ) : (
        <div className="cp-table-wrap" tabIndex={0} role="region" aria-label="Payments">
          <table className="cp-table">
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">For</th>
                <th scope="col">Amount</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row) => (
                <tr key={row.id}>
                  <th scope="row">{longDate(row.created_at)}</th>
                  <td>{planName(row.plan)}</td>
                  <td>${Number(row.amount).toFixed(2)}</td>
                  <td>{STATES[row.status] ?? row.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
