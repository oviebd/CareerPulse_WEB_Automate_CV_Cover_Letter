import type { Column } from '@/components/admin/parts';
import { plainCredits, usageName } from '@/lib/plain-usage';

export interface AiUsageRow {
  id: string;
  feature: string | null;
  category: string;
  model: string | null;
  input_tokens: number;
  output_tokens: number;
  credits_consumed: number;
  usd_cost?: number;
  created_at: string;
}

const count = (n: number) => n.toLocaleString('en-GB');

export const usageColumns: Column<AiUsageRow>[] = [
  {
    name: 'What',
    show: (r) => (
      <>
        {usageName(r.feature ?? r.category)}
        <span className="cp-small block font-normal">{r.feature ?? r.category}</span>
      </>
    ),
  },
  { name: 'Model', show: (r) => r.model ?? 'Unknown' },
  { name: 'Tokens in / out', show: (r) => `${count(r.input_tokens)} / ${count(r.output_tokens)}` },
  { name: 'Credits', show: (r) => plainCredits(Number(r.credits_consumed)) },
  { name: 'USD', show: (r) => (r.usd_cost == null ? '' : `$${Number(r.usd_cost).toFixed(4)}`) },
  {
    name: 'When',
    show: (r) => new Date(r.created_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
  },
];
