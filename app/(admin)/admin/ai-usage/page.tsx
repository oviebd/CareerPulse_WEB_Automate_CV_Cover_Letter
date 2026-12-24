'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DataTable } from '@/components/admin/parts';
import { usageColumns, type AiUsageRow } from '@/components/admin/usage-columns';
import { apiFetch } from '@/lib/api-fetch';

type Usage = {
  usage: (AiUsageRow & { user_email: string })[];
  token_stats?: { by_source: Record<string, number>; estimated_last_24h: number };
};

export default function AdminAiUsagePage() {
  const [typed, setTyped] = useState('');
  const [userId, setUserId] = useState('');
  const { data, isError } = useQuery({
    queryKey: ['admin-ai-usage', userId],
    queryFn: () => apiFetch<Usage>(`/api/admin/ai-usage?${new URLSearchParams({ limit: '50', ...(userId ? { userId } : {}) })}`),
  });

  const guessed = data?.token_stats?.estimated_last_24h ?? 0;
  const sources = Object.entries(data?.token_stats?.by_source ?? {});

  return (
    <>
      {guessed > 0 ? (
        <p role="alert" className="cp-problem mb-6">
          {guessed} {guessed === 1 ? 'request' : 'requests'} in the last 24 hours used estimated token counts, not the real ones. Check
          for billing or gateway errors.
        </p>
      ) : null}
      <form
        className="mb-7 flex max-w-[560px] flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setUserId(typed.trim());
        }}
      >
        <input
          type="search"
          className="cp-field !w-auto flex-[1_1_240px]"
          aria-label="Show one user, by their ID"
          placeholder="Show one user, by their ID"
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value);
            if (!e.target.value) setUserId('');
          }}
        />
        <button type="submit" className="cp-btn">
          Show
        </button>
      </form>
      <DataTable
        label="AI use"
        rows={data?.usage}
        failed={isError}
        empty="No AI requests yet."
        minWidth={940}
        columns={[{ name: 'User', show: (r) => r.user_email }, ...usageColumns]}
      />
      {sources.length > 0 ? (
        <p className="cp-small mt-5">
          Where token counts came from: {sources.map(([name, n]) => `${name} ${n.toLocaleString('en-GB')}`).join(', ')}
        </p>
      ) : null}
    </>
  );
}
