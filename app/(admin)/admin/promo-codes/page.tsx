'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DataTable, Field, TickRow } from '@/components/admin/parts';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useDeleteWithUndo } from '@/hooks/useDeleteWithUndo';
import { apiFetch } from '@/lib/api-fetch';
import { longDate, plainCredits } from '@/lib/plain-usage';
import type { PromoCode } from '@/types';

/** An ISO time as the day it falls on here, for a date field. */
function dayOf(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Makes a new code, or changes `promo`. */
function PromoForm({ promo, onDone }: { promo?: PromoCode; onDone?: () => void }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [code, setCode] = useState('');
  const [credits, setCredits] = useState(String(promo?.bonus_credits ?? 50));
  const [uses, setUses] = useState(promo?.max_redemptions != null ? String(promo.max_redemptions) : '');
  const [expires, setExpires] = useState(dayOf(promo?.expires_at ?? null));
  const [premium, setPremium] = useState(Boolean(promo?.grants_plan));
  const [on, setOn] = useState(promo?.is_active ?? true);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  function check(): string {
    const max = Number(uses);
    if (!promo && !code.trim()) return 'Give the code a name.';
    if (!premium && !(Number(credits) > 0)) return 'A code has to give credits, Premium, or both.';
    if (uses.trim() && (!Number.isInteger(max) || max < 1)) return 'Most uses must be 1 or more. Leave it empty for no limit.';
    if (promo && uses.trim() && max < promo.redemption_count) return `It has already been used ${promo.redemption_count} times.`;
    return '';
  }

  async function save() {
    const wrong = check();
    setProblem(wrong);
    if (wrong) return;
    setBusy(true);
    const body = {
      grants_plan: premium ? 'pro' : null,
      bonus_credits: Number(credits) || 0,
      max_redemptions: uses.trim() ? Number(uses) : null,
      // The code works until the end of that day. An unchanged day keeps its exact time.
      expires_at: !expires
        ? null
        : promo?.expires_at && expires === dayOf(promo.expires_at)
          ? promo.expires_at
          : new Date(`${expires}T23:59:59`).toISOString(),
      is_active: on,
    };
    try {
      if (promo) {
        await apiFetch(`/api/admin/promo-codes/${promo.id}`, { method: 'PATCH', body: JSON.stringify(body) });
      } else {
        await apiFetch('/api/admin/promo-codes', { method: 'POST', body: JSON.stringify({ code: code.trim(), ...body }) });
      }
      await queryClient.invalidateQueries({ queryKey: ['admin-promo-codes'] });
      toast(promo ? 'Saved.' : `${code.trim()} is ready.`, 'success');
      setCode('');
      onDone?.();
    } catch {
      setProblem(promo ? 'We couldn’t save that. Please try again.' : 'We couldn’t make that code. It may already exist.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className="grid items-end gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr))]">
        {promo ? null : (
          <Field
            label="Code"
            placeholder="WELCOME50"
            autoComplete="off"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
        )}
        <Field label="Bonus credits" type="number" min={0} value={credits} onChange={(e) => setCredits(e.target.value)} />
        <Field label="Most uses" optional type="number" min={1} placeholder="No limit" value={uses} onChange={(e) => setUses(e.target.value)} />
        <Field label="Last day" optional type="date" value={expires} onChange={(e) => setExpires(e.target.value)} />
      </div>
      <div className="mt-3 max-w-[320px]">
        <TickRow label="Also gives Premium" checked={premium} onChange={setPremium} />
        {promo ? <TickRow label="People can use it" checked={on} onChange={setOn} /> : null}
      </div>
      {problem ? (
        <p role="alert" className="cp-problem mt-3">
          {problem}
        </p>
      ) : null}
      <button type="submit" className="cp-btn mt-4" data-kind="blue" disabled={busy}>
        {busy ? 'Saving…' : promo ? 'Save' : 'Create code'}
      </button>
    </form>
  );
}

function stateOf(p: PromoCode): string {
  if (!p.is_active) return 'Off';
  if (p.expires_at && new Date(p.expires_at) < new Date()) return 'Expired';
  if (p.max_redemptions != null && p.redemption_count >= p.max_redemptions) return 'Used up';
  return 'On';
}

const urlOf = (p: PromoCode) => `/api/admin/promo-codes/${p.id}`;

export default function AdminPromoCodesPage() {
  const [editing, setEditing] = useState<PromoCode | null>(null);
  const { remove, isLeaving } = useDeleteWithUndo(['admin-promo-codes']);
  const { data, isError } = useQuery({
    queryKey: ['admin-promo-codes'],
    queryFn: () => apiFetch<PromoCode[]>('/api/admin/promo-codes'),
  });

  return (
    <>
      <section className="cp-panel mb-9">
        <h2 className="cp-h2 mb-5">New promo code</h2>
        <PromoForm />
      </section>
      <DataTable
        label="Promo codes"
        rows={data?.filter((p) => !isLeaving(urlOf(p)))}
        failed={isError}
        empty="No codes yet."
        minWidth={820}
        columns={[
          { name: 'Code', show: (p) => p.code },
          { name: 'Premium', show: (p) => (p.grants_plan ? 'Yes' : 'No') },
          { name: 'Credits', show: (p) => plainCredits(p.bonus_credits) },
          {
            name: 'Used',
            show: (p) => (p.max_redemptions == null ? p.redemption_count : `${p.redemption_count} of ${p.max_redemptions}`),
          },
          { name: 'Last day', show: (p) => longDate(p.expires_at) || 'No date' },
          { name: 'Status', show: stateOf },
          {
            name: '',
            show: (p) => (
              <span className="flex justify-end gap-1.5">
                <button type="button" className="cp-btn" data-size="small" aria-label={`Edit ${p.code}`} onClick={() => setEditing(p)}>
                  Edit
                </button>
                <button
                  type="button"
                  className="cp-btn !text-[var(--cp-error)]"
                  data-size="small"
                  aria-label={`Delete ${p.code}`}
                  onClick={() => remove(urlOf(p), `${p.code} deleted.`)}
                >
                  Delete
                </button>
              </span>
            ),
          },
        ]}
      />
      <Modal isOpen={editing !== null} onClose={() => setEditing(null)} title={editing?.code} className="max-w-xl">
        {editing ? <PromoForm promo={editing} onDone={() => setEditing(null)} /> : null}
      </Modal>
    </>
  );
}
