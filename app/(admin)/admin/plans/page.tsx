'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Field, TickRow } from '@/components/admin/parts';
import { useToast } from '@/components/ui/toast';
import { apiFetch } from '@/lib/api-fetch';

type Plan = { id: string; slug: string; name: string; description: string | null; is_active: boolean };

function PlanCard({ plan }: { plan: Plan }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [name, setName] = useState(plan.name);
  const [busy, setBusy] = useState(false);

  async function save(patch: Partial<Plan>) {
    setBusy(true);
    try {
      await apiFetch(`/api/admin/plans/${plan.id}`, { method: 'PATCH', body: JSON.stringify(patch) });
      await queryClient.invalidateQueries({ queryKey: ['admin-plans'] });
      toast('Saved.', 'success');
    } catch {
      toast('We couldn’t save that. Please try again.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="cp-panel">
      <h2 className="cp-h2">{plan.name}</h2>
      <p className="cp-soft mb-5 mt-1">{plan.description || plan.slug}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) void save({ name: name.trim() });
        }}
      >
        <Field label="Name shown to people" value={name} onChange={(e) => setName(e.target.value)} />
        <div className="mt-3">
          <TickRow label="On sale" checked={plan.is_active} disabled={busy} onChange={(is_active) => void save({ is_active })} />
        </div>
        {name.trim() && name.trim() !== plan.name ? (
          <button type="submit" className="cp-btn mt-3" data-kind="blue" disabled={busy}>
            Save name
          </button>
        ) : null}
      </form>
    </section>
  );
}

export default function AdminPlansPage() {
  const { data, isError } = useQuery({
    queryKey: ['admin-plans'],
    queryFn: () => apiFetch<Plan[]>('/api/admin/plans'),
  });
  if (isError) return <p className="cp-problem">We couldn’t load the plans. Reload the page to try again.</p>;
  if (!data) return <div className="cp-wait h-64" role="status" aria-label="Loading" />;
  if (data.length === 0) return <p className="cp-soft">There are no plans yet.</p>;
  return (
    <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))]">
      {data.map((plan) => (
        <PlanCard key={plan.id} plan={plan} />
      ))}
    </div>
  );
}
