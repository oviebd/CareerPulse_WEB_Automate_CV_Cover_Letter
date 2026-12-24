'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Seg } from '@/components/app/parts';
import { useToast } from '@/components/ui/toast';
import { invalidateCreditQueries } from '@/hooks/useCredits';
import type { Job } from '@/types/database';

type Tone = 'professional' | 'friendly' | 'concise';
type Drafts = Record<Tone, string>;

const TONES = [
  ['professional', 'Formal'],
  ['friendly', 'Friendly'],
  ['concise', 'Short'],
] as const;

/** What we know about the job, for the email. */
function contextOf(job: Job): string {
  return [
    `A polite follow-up on my application for ${job.job_title} at ${job.company_name}.`,
    job.contact_name ? `Addressed to ${job.contact_name}.` : '',
    job.applied_at ? `I applied on ${new Date(job.applied_at).toLocaleDateString('en-GB')}.` : '',
    job.job_summary ?? '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function FollowUpEmail({ job }: { job: Job }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [drafts, setDrafts] = useState<Drafts | null>(null);
  const [tone, setTone] = useState<Tone>('professional');
  const [busy, setBusy] = useState(false);

  async function draft() {
    setBusy(true);
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tool: 'cold_email', payload: { context: contextOf(job) } }),
      });
      const data = (await res.json()) as { result?: Partial<Drafts>; error?: string };
      if (!res.ok || !data.result) {
        toast(
          data.error === 'INSUFFICIENT_CREDITS'
            ? 'You don’t have enough credits for this.'
            : 'We couldn’t write the email. Please try again.',
          'error'
        );
        return;
      }
      setDrafts({ professional: '', friendly: '', concise: '', ...data.result });
      void invalidateCreditQueries(queryClient);
    } catch {
      toast('We couldn’t write the email. Please try again.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="cp-panel flex flex-col items-start gap-3.5" aria-labelledby="follow-up">
      <div className="app-head">
        <h2 id="follow-up">Write a follow-up email</h2>
      </div>
      {drafts ? (
        <>
          <Seg label="Tone" options={TONES} value={tone} onChange={setTone} />
          <textarea
            className="cp-field"
            rows={9}
            aria-label="Follow-up email"
            value={drafts[tone]}
            onChange={(e) => setDrafts({ ...drafts, [tone]: e.target.value })}
          />
          <div className="flex gap-2">
            <button
              type="button"
              className="cp-btn"
              data-kind="dark"
              data-size="small"
              onClick={() =>
                void navigator.clipboard.writeText(drafts[tone]).then(
                  () => toast('Copied', 'success'),
                  () => toast('We couldn’t copy it. Select the text instead.', 'error')
                )
              }
            >
              Copy
            </button>
            <button type="button" className="cp-btn" data-kind="plain" data-size="small" onClick={() => setDrafts(null)}>
              Discard
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="cp-soft max-w-[38ch]">
            We’ll draft a short, polite email to {job.contact_name?.trim() || 'the recruiter'}. You send it yourself.
          </p>
          <button type="button" className="cp-btn mt-1.5" data-kind="dark" disabled={busy} onClick={() => void draft()}>
            {busy ? 'Drafting…' : 'Draft it'}
          </button>
        </>
      )}
    </section>
  );
}
