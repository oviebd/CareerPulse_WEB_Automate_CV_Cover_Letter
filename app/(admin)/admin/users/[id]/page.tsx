'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BackLink } from '@/components/app/parts';
import { DataTable, Field, StatTile, TickRow } from '@/components/admin/parts';
import { usageColumns, type AiUsageRow } from '@/components/admin/usage-columns';
import { useToast } from '@/components/ui/toast';
import { apiFetch } from '@/lib/api-fetch';
import { longDate, plainCredits } from '@/lib/plain-usage';
import type { CreditTransaction } from '@/types';

type AdminUserDetail = {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  is_active: boolean;
  created_at: string;
  subscription_tier: string;
  promo_code_used: string | null;
  can_use_ai: boolean;
  can_create_documents: boolean;
  can_use_interview_prep: boolean;
  balance: number;
};

type Settings = {
  subscription_tier: 'free' | 'pro';
  role: 'user' | 'super_admin';
  is_active: boolean;
  can_use_ai: boolean;
  can_create_documents: boolean;
  can_use_interview_prep: boolean;
};

const settingsOf = (u: AdminUserDetail): Settings => ({
  subscription_tier: u.subscription_tier === 'pro' ? 'pro' : 'free',
  role: u.role === 'super_admin' ? 'super_admin' : 'user',
  is_active: u.is_active !== false,
  can_use_ai: u.can_use_ai !== false,
  can_create_documents: u.can_create_documents !== false,
  can_use_interview_prep: u.can_use_interview_prep !== false,
});

export default function AdminUserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [changes, setChanges] = useState<Partial<Settings>>({});
  const [amount, setAmount] = useState('50');
  const [note, setNote] = useState('Admin grant');
  const [busy, setBusy] = useState<'settings' | 'credits' | null>(null);

  const { data, isError } = useQuery({
    queryKey: ['admin-user', id],
    queryFn: () => apiFetch<{ user: AdminUserDetail; transactions: CreditTransaction[] }>(`/api/admin/users/${id}`),
  });
  const usage = useQuery({
    queryKey: ['admin-user-ai-usage', id],
    queryFn: () => apiFetch<{ usage: AiUsageRow[] }>(`/api/admin/ai-usage?userId=${id}&limit=30`),
  });

  const back = <BackLink href="/admin/users">Users</BackLink>;
  if (isError) {
    return (
      <>
        {back}
        <p className="cp-problem">We couldn’t load this user.</p>
      </>
    );
  }
  if (!data) return <div className="cp-wait h-80" role="status" aria-label="Loading" />;

  const { user } = data;
  const settings = { ...settingsOf(user), ...changes };
  const set = (patch: Partial<Settings>) => setChanges((c) => ({ ...c, ...patch }));
  const extra = Number(amount);

  async function save() {
    setBusy('settings');
    try {
      await apiFetch(`/api/admin/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...settings,
          subscription_status: settings.subscription_tier === 'pro' ? 'active' : 'inactive',
        }),
      });
      await queryClient.invalidateQueries({ queryKey: ['admin-user', id] });
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      setChanges({});
      toast('Saved.', 'success');
    } catch {
      toast('We couldn’t save that. Please try again.', 'error');
    } finally {
      setBusy(null);
    }
  }

  async function adjust() {
    setBusy('credits');
    try {
      await apiFetch(`/api/admin/users/${id}/credits/adjust`, {
        method: 'POST',
        body: JSON.stringify({ amount: extra, description: note }),
      });
      await queryClient.invalidateQueries({ queryKey: ['admin-user', id] });
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      toast('Credits changed.', 'success');
    } catch {
      toast('We couldn’t change the credits. Please try again.', 'error');
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      {back}
      <h2 className="text-[clamp(28px,3.4vw,40px)] font-semibold leading-tight tracking-[-0.035em] [overflow-wrap:anywhere]">
        {user.full_name || user.email}
      </h2>
      {user.full_name ? <p className="cp-soft mt-1">{user.email}</p> : null}

      <div className="mt-7 grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr))]">
        <StatTile label="Credits" value={plainCredits(user.balance)} tone="azure" />
        <StatTile label="Joined" value={new Date(user.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' })} />
        <StatTile label="Promo code" value={user.promo_code_used ?? 'None'} />
      </div>

      <div className="mt-5 grid items-start gap-5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,400px),1fr))]">
        <form
          className="cp-panel"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <h3 className="cp-h2 mb-5">Account</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              <span className="cp-label">Plan</span>
              <select
                className="cp-field"
                value={settings.subscription_tier}
                onChange={(e) => set({ subscription_tier: e.target.value as Settings['subscription_tier'] })}
              >
                <option value="free">Free</option>
                <option value="pro">Premium</option>
              </select>
            </label>
            <label>
              <span className="cp-label">Role</span>
              <select className="cp-field" value={settings.role} onChange={(e) => set({ role: e.target.value as Settings['role'] })}>
                <option value="user">User</option>
                <option value="super_admin">Admin</option>
              </select>
            </label>
          </div>
          <div className="mt-4">
            <TickRow
              label="Can sign in"
              hint="Turn off to suspend the account."
              checked={settings.is_active}
              onChange={(is_active) => set({ is_active })}
            />
            <TickRow label="Can use AI" checked={settings.can_use_ai} onChange={(can_use_ai) => set({ can_use_ai })} />
            <TickRow
              label="Can make CVs and letters"
              checked={settings.can_create_documents}
              onChange={(can_create_documents) => set({ can_create_documents })}
            />
            <TickRow
              label="Can use interview prep"
              checked={settings.can_use_interview_prep}
              onChange={(can_use_interview_prep) => set({ can_use_interview_prep })}
            />
          </div>
          <button type="submit" className="cp-btn mt-4" data-kind="blue" disabled={busy !== null || Object.keys(changes).length === 0}>
            {busy === 'settings' ? 'Saving…' : 'Save'}
          </button>
        </form>

        <form
          className="cp-panel"
          onSubmit={(e) => {
            e.preventDefault();
            void adjust();
          }}
        >
          <h3 className="cp-h2">Add or take credits</h3>
          <p className="cp-soft mb-5 mt-1">A minus takes credits away.</p>
          <div className="grid gap-4">
            <Field label="Credits" type="number" step="any" value={amount} onChange={(e) => setAmount(e.target.value)} />
            <Field label="Note" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <button type="submit" className="cp-btn mt-5" data-kind="dark" disabled={busy !== null || !extra || !Number.isFinite(extra)}>
            {busy === 'credits' ? 'Saving…' : extra < 0 ? `Take ${plainCredits(-extra)}` : `Add ${plainCredits(extra || 0)}`}
          </button>
        </form>
      </div>

      <h3 className="cp-h2 mb-5 mt-14">AI use</h3>
      <DataTable
        label="AI use"
        rows={usage.data?.usage}
        failed={usage.isError}
        empty="They haven’t used AI yet."
        minWidth={820}
        columns={usageColumns}
      />
      <h3 className="cp-h2 mb-5 mt-14">Credit changes</h3>
      <DataTable
        label="Credit changes"
        rows={data.transactions ?? []}
        empty="No changes yet."
        minWidth={560}
        columns={[
          { name: 'What', show: (t) => t.description || t.type.replace(/_/g, ' ') },
          { name: 'Kind', show: (t) => t.type.replace(/_/g, ' ') },
          { name: 'Date', show: (t) => longDate(t.created_at) },
          { name: 'Credits', show: (t) => `${t.amount > 0 ? '+' : '−'}${plainCredits(Math.abs(Number(t.amount)))}` },
        ]}
      />
    </>
  );
}
