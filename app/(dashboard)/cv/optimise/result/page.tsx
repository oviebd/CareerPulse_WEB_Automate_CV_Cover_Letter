'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageTitle, Ring, Seg, Tick } from '@/components/app/parts';
import { drawPage } from '@/components/app/DocumentThumb';
import { matchWords } from '@/components/cv/optimise/InsightPanel';
import { DocumentPrintPreviewFrame } from '@/components/shared/DocumentPrintPreviewFrame';
import { DownloadMenu } from '@/components/shared/DownloadMenu';
import { useToast } from '@/components/ui/toast';
import { useDocumentDownload } from '@/hooks/useDocumentDownload';
import { usePreviewBlobUrl } from '@/hooks/usePreviewBlobUrl';
import { apiFetch } from '@/lib/api-fetch';
import { downloadCvExport, exportCoverLetter, type ExportFormat } from '@/lib/export-client';
import {
  optimiseDraftNeedsPersist,
  persistOptimiseDraft,
  persistScopeForDraft,
} from '@/lib/optimise-persist-draft';
import { optimisedCvJsonToCvData, parseOptimisedCvText } from '@/lib/optimise-result';
import { useOptimiseDraftStore } from '@/stores/useOptimiseDraftStore';
import type { CoverLetter, CVProfile, DraftResult, JobStatus } from '@/types';
import '@/components/applications/applications.css';

type Part = 'cv' | 'letter';

const PARTS = [
  ['cv', 'CV'],
  ['letter', 'Cover letter'],
] as const;

async function postHtml(url: string, body: unknown): Promise<string> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error('preview failed');
  return res.text();
}

/** The document as it will download. Until it is saved, it is drawn from what was just written. */
async function drawResult(part: Part, draft: DraftResult): Promise<string> {
  if (part === 'cv') {
    if (draft.savedCvId) return drawPage({ cv: await apiFetch<CVProfile>(`/api/cvs/${draft.savedCvId}`) });
    const parsed = parseOptimisedCvText(draft.cv ?? '');
    if (!parsed.ok) throw new Error(parsed.message);
    return postHtml('/api/cv/preview-html', {
      template_id: 'classic',
      accent_color: '#2563EB',
      cv: optimisedCvJsonToCvData(parsed.object),
    });
  }
  if (draft.savedCoverLetterId) {
    return drawPage({ letter: await apiFetch<CoverLetter>(`/api/cover-letters/${draft.savedCoverLetterId}`) });
  }
  return postHtml('/api/cover-letter/preview-html', {
    template_id: 'cl-classic',
    accent_color: '#2563EB',
    content: draft.coverLetter ?? '',
    original_cv_id: draft.originalCvId,
    company_name: draft.analysis?.company ?? draft.companyName ?? null,
    job_title: draft.analysis?.jobTitle ?? draft.jobTitle ?? null,
  });
}

function Preview({ part, draft }: { part: Part; draft: DraftResult }) {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['result-page', part, draft.originalCvId, draft.savedCvId, draft.savedCoverLetterId, draft.cv, draft.coverLetter],
    queryFn: () => drawResult(part, draft),
    staleTime: 0,
    refetchOnWindowFocus: false,
    retry: 1,
  });
  const src = usePreviewBlobUrl(data ?? null);
  const name = part === 'cv' ? 'CV' : 'cover letter';

  if (isError) {
    return (
      <div className="flex min-h-[360px] flex-col items-center justify-center gap-3 text-center" role="alert">
        <p className="cp-h3">We couldn’t show your {name}.</p>
        <p className="cp-soft">Your text is safe.</p>
        <button type="button" className="cp-btn" data-kind="card" data-size="small" onClick={() => void refetch()}>
          Try again
        </button>
      </div>
    );
  }
  if (isPending || !src) {
    return (
      <div className="cp-sheet grid place-items-center" style={{ aspectRatio: '794 / 1123' }} role="status">
        <span className="cp-spin" aria-hidden />
        <span className="sr-only">Showing your {name}…</span>
      </div>
    );
  }
  return <DocumentPrintPreviewFrame key={src} src={src} title={`Your ${name}`} />;
}

export default function ApplicationResultPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const draft = useOptimiseDraftStore((s) => s.draft);
  const setDraft = useOptimiseDraftStore((s) => s.setDraft);
  const [picked, setPicked] = useState<Part>('cv');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!draft) router.replace('/applications/new');
  }, [draft, router]);

  const save = useCallback(async () => {
    const current = useOptimiseDraftStore.getState().draft;
    if (!current || !optimiseDraftNeedsPersist(current)) return;
    setSaving(true);
    try {
      await persistOptimiseDraft(persistScopeForDraft(current));
      for (const key of ['all-cvs', 'cover-letters', 'job-specific-cvs']) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
    } catch {
      toast('It isn’t saved yet. Please press Save to try again.', 'error');
    } finally {
      setSaving(false);
    }
  }, [queryClient, toast]);

  // Normally it is saved by now. If that failed, try once more here.
  const tried = useRef(false);
  useEffect(() => {
    if (!draft || tried.current) return;
    tried.current = true;
    void save();
  }, [draft, save]);

  const jobId = draft?.savedJobId ?? null;
  const { data: job } = useQuery({
    queryKey: ['optimise-job-status', jobId],
    queryFn: () => apiFetch<{ status: JobStatus }>(`/api/jobs/${jobId}`),
    enabled: Boolean(jobId),
  });
  const tracked = job ? job.status !== 'none' : Boolean(draft?.isTracked);

  const track = useMutation({
    mutationFn: async (on: boolean) => {
      await apiFetch(`/api/jobs/${jobId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: on ? 'apply_later' : 'none' }),
      });
      const current = useOptimiseDraftStore.getState().draft;
      if (current) setDraft({ ...current, isTracked: on });
      queryClient.setQueryData(['optimise-job-status', jobId], { status: on ? 'apply_later' : 'none' });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['job-applications'] });
      void queryClient.invalidateQueries({ queryKey: ['tracked-jobs-count'] });
    },
    onError: () => toast('We couldn’t change that. Please try again.', 'error'),
  });

  const wrote = draft?.generationType ?? 'cv';
  const part: Part = wrote === 'both' ? picked : wrote === 'coverLetter' ? 'letter' : 'cv';
  const run = useCallback(
    async (format: ExportFormat) => {
      const d = useOptimiseDraftStore.getState().draft;
      if (part === 'cv') return d?.savedCvId ? downloadCvExport({ job_cv_id: d.savedCvId }, format) : 'error';
      if (!d?.savedCoverLetterId) return 'error';
      // The saved letter, with any edits made since.
      const letter = await apiFetch<CoverLetter>(`/api/cover-letters/${d.savedCoverLetterId}`).catch(() => null);
      return letter
        ? exportCoverLetter(
            {
              id: letter.id,
              templateId: letter.template_id ?? undefined,
              content: letter.content ?? '',
              company_name: letter.company_name,
              job_title: letter.job_title,
            },
            format
          )
        : 'error';
    },
    [part]
  );
  const { download, busy, canPdf, canWord } = useDocumentDownload(run);

  if (!draft) return null;

  const company = (draft.analysis?.company ?? draft.companyName)?.trim();
  const savedId = part === 'cv' ? draft.savedCvId : draft.savedCoverLetterId;
  const unsaved = optimiseDraftNeedsPersist(draft);
  const score = draft.analysis?.matchPercentage;
  const words = draft.extractedKeywords ?? [];
  const improved = draft.bulletsImproved ?? 0;
  const changes = [
    ...(draft.aiChangesSummary ? [draft.aiChangesSummary] : []),
    ...(improved > 0 ? [`${improved} ${improved === 1 ? 'line of your work is' : 'lines of your work are'} now clearer.`] : []),
  ];

  return (
    <>
      <PageTitle
        soft="Check it, then send it."
        actions={
          wrote === 'both' ? <Seg label="Document" options={PARTS} value={part} onChange={setPicked} /> : undefined
        }
      >
        {company ? `Ready for ${company}.` : 'Your application is ready.'}
      </PageTitle>

      <div className="app-result cp-rise" style={{ animationDelay: '.1s' }}>
        <section className="cp-panel app-result-page" aria-label={part === 'cv' ? 'Your CV' : 'Your cover letter'}>
          <Preview key={part} part={part} draft={draft} />
        </section>

        <div className="app-result-side">
          {typeof score === 'number' ? (
            <section className="cp-panel flex items-center gap-6" data-tone="dark" aria-label="Match">
              <Ring value={score} size={104} color="#8fb2fa" track="#33373f" />
              <div>
                <h2 className="cp-h2">{matchWords(score)}</h2>
                <p className="cp-soft">That was your CV before these changes.</p>
              </div>
            </section>
          ) : null}

          {part === 'cv' && (changes.length > 0 || words.length > 0) ? (
            <section className="cp-panel" aria-labelledby="what-changed">
              <h2 id="what-changed" className="cp-h2">
                What we changed
              </h2>
              {changes.length > 0 ? (
                <ul className="cp-ticks mt-5">
                  {changes.map((line) => (
                    <li key={line}>
                      <Tick />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {words.length > 0 ? (
                <>
                  <h3 className="cp-h3 mb-3 mt-6">Words the job uses</h3>
                  <div className="cp-chips">
                    {words.slice(0, 14).map((word) => (
                      <span key={word} className="cp-tag" style={{ background: 'var(--cp-card)' }}>
                        {word}
                      </span>
                    ))}
                  </div>
                </>
              ) : null}
            </section>
          ) : null}

          {part === 'letter' ? (
            <section className="cp-panel" aria-label="Before you send it">
              <h2 className="cp-h2">Before you send it</h2>
              <p className="cp-soft mt-2">
                Read it once out loud. Add the hiring manager’s name if you know it, and make sure every line sounds like
                you.
              </p>
            </section>
          ) : null}

          <div className="app-actions">
            {unsaved ? (
              <button type="button" className="cp-btn" data-kind="blue" disabled={saving} onClick={() => void save()}>
                {saving ? 'Saving…' : 'Save'}
              </button>
            ) : null}
            {savedId ? (
              <>
                <Link
                  href={part === 'cv' ? `/cv/job-specific/${savedId}/edit` : `/cover-letters/${savedId}`}
                  className="cp-btn"
                  data-kind={unsaved ? undefined : 'blue'}
                >
                  {part === 'cv' ? 'Edit CV' : 'Edit letter'}
                </Link>
                <DownloadMenu busy={busy} canPdf={canPdf} canWord={canWord} onPick={download} />
              </>
            ) : null}
            {unsaved ? null : (
              <span className="cp-small ml-1.5" role="status">
                Saved in Documents
              </span>
            )}
          </div>

          {jobId ? (
            <div>
              <label className="app-track">
                <input
                  type="checkbox"
                  checked={tracked}
                  disabled={track.isPending}
                  onChange={(e) => track.mutate(e.target.checked)}
                />
                Keep {company || 'this job'} in my applications
              </label>
              {tracked ? (
                <Link href={`/applications/${jobId}`} className="cp-link inline-flex min-h-[44px] items-center">
                  Open the application
                </Link>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
