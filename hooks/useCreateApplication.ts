'use client';

import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { invalidateCreditQueries } from '@/hooks/useCredits';
import { useToast } from '@/components/ui/toast';
import {
  optimiseDraftNeedsPersist,
  persistOptimiseDraft,
  persistScopeForDraft,
} from '@/lib/optimise-persist-draft';
import { useOptimiseDraftStore } from '@/stores/useOptimiseDraftStore';
import { useOptimiseEditDraftStore } from '@/stores/useOptimiseEditDraftStore';
import type { DraftResult, GenerationType, JobAnalysisResult } from '@/types';

/** Nothing was written. The message can be shown as it is. */
export class CreateApplicationError extends Error {
  constructor(
    message: string,
    readonly reason: 'credits' | 'other' = 'other'
  ) {
    super(message);
    this.name = 'CreateApplicationError';
  }
}

export interface NewApplication {
  coreCvId: string;
  jobDescription: string;
  generationType: GenerationType;
  jobTitle?: string;
  companyName?: string;
  jobUrl?: string;
  analysis?: JobAnalysisResult | null;
  /** Puts the job in the list of applications straight away. */
  track?: boolean;
}

interface OptimiseResponse {
  cv?: string;
  cvContent?: string;
  coverLetter?: string;
  generationType?: GenerationType;
  extractedKeywords?: string[];
  jobTitle?: string | null;
  companyName?: string | null;
  ai_changes_summary?: string;
  bullets_improved?: number;
  warnings?: string[];
}

async function requestDocuments(app: NewApplication): Promise<OptimiseResponse> {
  const res = await fetch('/api/cv/optimise', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      job_title: app.jobTitle?.trim() || undefined,
      company_name: app.companyName?.trim() || undefined,
      job_description: app.jobDescription.trim(),
      core_cv_id: app.coreCvId,
      generationType: app.generationType,
    }),
  });
  if (res.ok) return (await res.json()) as OptimiseResponse;
  const { error } = (await res.json().catch(() => ({}))) as { error?: unknown };
  if (error === 'INSUFFICIENT_CREDITS') {
    throw new CreateApplicationError('You don’t have enough credits for this.', 'credits');
  }
  if (error === 'RATE_LIMIT') {
    throw new CreateApplicationError('That was a lot at once. Wait a moment, then try again.');
  }
  throw new CreateApplicationError(typeof error === 'string' ? error : 'Something went wrong. Please try again.');
}

/** A new job only shows in the list once it has a stage. */
async function trackJob(jobId: string): Promise<boolean> {
  const res = await fetch(`/api/jobs/${jobId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'apply_later' }),
  });
  return res.ok;
}

/** The result page and the editor each read their own copy of a new application. */
function toEditDraft(draft: DraftResult) {
  return {
    cvContent: draft.cv ?? '',
    coverLetter: draft.coverLetter,
    generationType: draft.generationType,
    originalCvId: draft.originalCvId,
    jobTitle: draft.jobTitle ?? draft.analysis?.jobTitle ?? null,
    companyName: draft.companyName ?? draft.analysis?.company ?? null,
    jobDescription: draft.jobDescription,
    jobUrl: draft.jobUrl,
    analysis: draft.analysis,
    savedJobId: draft.savedJobId,
    savedCvId: draft.savedCvId,
    savedCoverLetterId: draft.savedCoverLetterId ?? null,
    extractedKeywords: draft.extractedKeywords ?? [],
    aiChangesSummary: draft.aiChangesSummary ?? null,
    bulletsImproved: draft.bulletsImproved ?? 0,
    isTracked: draft.isTracked,
    coverLetterTone: draft.coverLetterTone,
    coverLetterLength: draft.coverLetterLength,
    coverLetterEmphasis: draft.coverLetterEmphasis ?? null,
  };
}

/** Writes a CV and cover letter for a job and saves them; /cv/optimise/result then shows them. */
export function useCreateApplication() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const setDraft = useOptimiseDraftStore((s) => s.setDraft);
  const setCvEditDraft = useOptimiseEditDraftStore((s) => s.setCvEditDraft);
  const [phase, setPhase] = useState<'writing' | 'saving' | null>(null);

  const create = useCallback(
    async (app: NewApplication): Promise<void> => {
      setPhase('writing');
      try {
        const data = await requestDocuments(app).catch((e: unknown) => {
          throw e instanceof CreateApplicationError
            ? e
            : new CreateApplicationError('We couldn’t reach the server. Check your connection and try again.');
        });
        data.warnings?.forEach((w) => toast(w, 'info'));

        const analysis = app.analysis ?? null;
        const draft: DraftResult = {
          cv: data.cv ?? data.cvContent,
          coverLetter: data.coverLetter,
          generationType: data.generationType ?? app.generationType,
          jobDescription: app.jobDescription.trim(),
          jobUrl: app.jobUrl?.trim() || null,
          analysis,
          originalCvId: app.coreCvId,
          savedJobId: null,
          savedCvId: null,
          savedCoverLetterId: null,
          isTracked: false,
          extractedKeywords: data.extractedKeywords ?? analysis?.keywords ?? [],
          jobTitle: data.jobTitle ?? analysis?.jobTitle ?? null,
          companyName: data.companyName ?? analysis?.company ?? null,
          aiChangesSummary: data.ai_changes_summary,
          bulletsImproved: data.bullets_improved,
          warnings: data.warnings,
        };
        setDraft(draft);
        setCvEditDraft(toEditDraft(draft));
        void invalidateCreditQueries(queryClient);

        if (!optimiseDraftNeedsPersist(draft)) return;
        setPhase('saving');
        try {
          await persistOptimiseDraft(persistScopeForDraft(draft));
          let saved = useOptimiseDraftStore.getState().draft;
          if (app.track && saved?.savedJobId && (await trackJob(saved.savedJobId))) {
            saved = { ...saved, isTracked: true };
            setDraft(saved);
          }
          if (saved) setCvEditDraft(toEditDraft(saved));
          for (const key of ['job-specific-cvs', 'cover-letters', 'all-cvs', 'job-applications']) {
            void queryClient.invalidateQueries({ queryKey: [key] });
          }
        } catch (e) {
          // The documents exist: the result page can save them again.
          toast(
            e instanceof Error ? e.message : 'Written, but not saved yet. You can save it on the next page.',
            'error'
          );
        }
      } finally {
        setPhase(null);
      }
    },
    [queryClient, setCvEditDraft, setDraft, toast]
  );

  return { create, phase };
}
