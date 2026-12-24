'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Field } from '@/components/admin/parts';
import { useToast } from '@/components/ui/toast';
import { apiFetch } from '@/lib/api-fetch';

type Rule = {
  input_token_unit: number;
  input_token_credits: number;
  output_token_unit: number;
  output_token_credits: number;
};
type CreditSettings = { initial_free_credits: number; active_rule: Rule };

const FIELDS: readonly (readonly [keyof Rule, string])[] = [
  ['input_token_unit', 'Tokens read, per unit'],
  ['input_token_credits', 'Credits per unit read'],
  ['output_token_unit', 'Tokens written, per unit'],
  ['output_token_credits', 'Credits per unit written'],
];

export default function AdminCreditsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data, isError } = useQuery({
    queryKey: ['admin-credit-settings'],
    queryFn: () => apiFetch<CreditSettings>('/api/admin/settings/credits'),
  });
  // Text, so a field can be empty while someone types.
  const [form, setForm] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState('');

  if (isError) return <p className="cp-problem">We couldn’t load the settings. Reload the page to try again.</p>;
  if (!data) return <div className="cp-wait h-80 max-w-[720px]" role="status" aria-label="Loading" />;

  const saved: Record<string, number> = { initial_free_credits: data.initial_free_credits, ...pick(data.active_rule) };
  const value = (key: string) => form[key] ?? String(saved[key]);
  const edit = (key: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setProblem('');
    setForm((f) => ({ ...f, [key]: e.target.value }));
  };

  async function save() {
    const body = Object.fromEntries(Object.keys(saved).map((key) => [key, Number(value(key))]));
    const wrong = Object.keys(saved).some(
      (key) => !value(key).trim() || !Number.isFinite(body[key]) || body[key] < (key.endsWith('_unit') ? 1 : 0)
    );
    if (wrong) {
      setProblem('Fill in every number. Units must be 1 or more.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/admin/settings/credits', { method: 'PUT', body: JSON.stringify(body) });
      await queryClient.invalidateQueries({ queryKey: ['admin-credit-settings'] });
      setForm({});
      toast('Saved.', 'success');
    } catch {
      setProblem('We couldn’t save that. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      className="cp-panel max-w-[720px]"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <h2 className="cp-h2 mb-5">How credits are counted</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2 sm:max-w-[calc(50%-8px)]">
          <Field
            label="Free credits for new users"
            type="number"
            step="any"
            min={0}
            value={value('initial_free_credits')}
            onChange={edit('initial_free_credits')}
          />
        </div>
        {FIELDS.map(([key, label]) => (
          <Field key={key} label={label} type="number" step="any" min={0} value={value(key)} onChange={edit(key)} />
        ))}
      </div>
      <p className="cp-small mb-5 mt-4">Changes count from the next request. Past use stays the same.</p>
      {problem ? (
        <p role="alert" className="cp-problem mb-5">
          {problem}
        </p>
      ) : null}
      <button type="submit" className="cp-btn" data-kind="blue" disabled={saving}>
        {saving ? 'Saving…' : 'Save'}
      </button>
    </form>
  );
}

function pick(rule: Rule): Rule {
  const { input_token_unit, input_token_credits, output_token_unit, output_token_credits } = rule;
  return { input_token_unit, input_token_credits, output_token_unit, output_token_credits };
}
