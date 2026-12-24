'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Redo2, Undo2 } from 'lucide-react';
import { PHONE_EDITOR } from '@/components/cv/on-page/CVPageEditor';
import { DownloadMenu } from '@/components/shared/DownloadMenu';
import { UnsavedLeaveModal } from '@/components/shared/UnsavedLeaveModal';
import { useToast } from '@/components/ui/toast';
import { useUpdateCoverLetter } from '@/hooks/useCoverLetters';
import { invalidateCreditQueries } from '@/hooks/useCredits';
import { useDebouncedAutosave } from '@/hooks/useDebouncedAutosave';
import { useDocumentDownload } from '@/hooks/useDocumentDownload';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { usePreviewBlobUrl } from '@/hooks/usePreviewBlobUrl';
import { useSubscription } from '@/hooks/useSubscription';
import { useCoverLetterTemplates } from '@/hooks/useTemplates';
import { useTextHistory } from '@/hooks/useTextHistory';
import { apiFetch } from '@/lib/api-fetch';
import { defaultCoverLetterDisplayName, isPlaceholderClName } from '@/lib/cv-display-name';
import { exportCoverLetter, type ExportFormat } from '@/lib/export-client';
import type { CoverLetter, CoverLetterLength, CoverLetterTone } from '@/types';
import type { Job } from '@/types/database';
import { LetterPage } from './LetterPage';
import { LetterPanel, LETTER_COLOURS, type LetterFields, type RewriteWish } from './LetterPanel';
import '@/components/cv/on-page/on-page.css';
import './letter.css';

function fieldsOf(letter: CoverLetter, job: Job | null): LetterFields {
  return {
    content: letter.content ?? '',
    template: letter.template_id?.trim() || 'cl-classic',
    company: job?.company_name ?? letter.company_name ?? '',
    job: job?.job_title ?? letter.job_title ?? '',
    manager: letter.hiring_manager_name ?? '',
    name: letter.applicant_name ?? '',
    role: letter.applicant_role ?? '',
    email: letter.applicant_email ?? '',
    phone: letter.applicant_phone ?? '',
    city: letter.applicant_location ?? '',
  };
}

/** The names the server uses. */
function toRow(f: LetterFields) {
  const text = (value: string) => value.trim() || null;
  return {
    content: f.content,
    template_id: f.template,
    company_name: text(f.company),
    job_title: text(f.job),
    hiring_manager_name: text(f.manager),
    applicant_name: text(f.name),
    applicant_role: text(f.role),
    applicant_email: text(f.email),
    applicant_phone: text(f.phone),
    applicant_location: text(f.city),
  };
}

const colourKey = (id: string) => `letter-colour-${id}`;

function savedColour(id: string): string {
  try {
    const saved = window.localStorage.getItem(colourKey(id));
    if (LETTER_COLOURS.some(([, hex]) => hex === saved)) return saved!;
  } catch {
    /* storage is blocked */
  }
  return LETTER_COLOURS[0][1];
}

/** Writes the letter's page as HTML, a moment after the last change. */
function useLetterHtml(id: string, fields: LetterFields, colour: string) {
  const [page, setPage] = useState<{ html: string; text: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [again, setAgain] = useState(0);
  const first = useRef(true);

  useEffect(() => {
    const stop = new AbortController();
    const timer = setTimeout(
      async () => {
        first.current = false;
        try {
          const res = await fetch('/api/cover-letter/preview-html', {
            method: 'POST',
            signal: stop.signal,
            headers: { 'Content-Type': 'application/json' },
            // Emptied fields go as '' so they don't fall back to what was saved.
            body: JSON.stringify({
              cover_letter_id: id,
              content: fields.content,
              template_id: fields.template,
              accent_color: colour,
              company_name: fields.company,
              job_title: fields.job,
              hiring_manager_name: fields.manager,
              applicant_name: fields.name,
              applicant_role: fields.role,
              applicant_email: fields.email,
              applicant_phone: fields.phone,
              applicant_location: fields.city,
            }),
          });
          if (!res.ok) throw new Error('preview failed');
          setPage({ html: await res.text(), text: fields.content });
          setFailed(false);
        } catch {
          if (!stop.signal.aborted) setFailed(true);
        }
      },
      first.current ? 0 : 700
    );
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [id, fields, colour, again]);

  return { page, failed, retry: () => setAgain((n) => n + 1) };
}

export function LetterEditor({ letter, job }: { letter: CoverLetter; job: Job | null }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { tier } = useSubscription();
  const { data: templates = [] } = useCoverLetterTemplates();
  const { mutateAsync } = useUpdateCoverLetter();
  const phone = useMediaQuery(PHONE_EDITOR);

  const [fields, setFields] = useState(() => fieldsOf(letter, job));
  const [saved, setSaved] = useState(() => JSON.stringify(fieldsOf(letter, job)));
  const [colour, setColour] = useState(() => savedColour(letter.id));
  const [pages, setPages] = useState(1);
  const [rewriting, setRewriting] = useState(false);
  const [asking, setAsking] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const latest = useRef(fields);
  latest.current = fields;

  const change = useCallback((patch: Partial<LetterFields>) => setFields((f) => ({ ...f, ...patch })), []);
  const setContent = useCallback((content: string) => change({ content }), [change]);
  const history = useTextHistory(fields.content, setContent, true);

  const { page, failed, retry } = useLetterHtml(letter.id, fields, colour);
  const src = usePreviewBlobUrl(page?.html ?? null);

  const now = JSON.stringify(fields);
  const isDirty = now !== saved;
  const jobId = letter.job_ids?.[0];

  const save = useCallback(async (): Promise<boolean> => {
    const f = latest.current;
    try {
      await mutateAsync({
        id: letter.id,
        ...toRow(f),
        ...(letter.name?.trim() && !isPlaceholderClName(letter.name)
          ? {}
          : { name: defaultCoverLetterDisplayName({ applicantName: f.name, jobTitle: f.job, companyName: f.company }) }),
      });
      const before = JSON.parse(saved) as LetterFields;
      if (jobId && (before.company !== f.company || before.job !== f.job)) {
        const names = { company_name: f.company.trim() || 'Company', job_title: f.job.trim() || 'Role' };
        await apiFetch(`/api/jobs/${jobId}`, { method: 'PATCH', body: JSON.stringify(names) });
        queryClient.setQueryData<Job>(['job', jobId], (j) => (j ? { ...j, ...names } : j));
        void queryClient.invalidateQueries({ queryKey: ['job-applications'] });
      }
      setSaved(JSON.stringify(f));
      return true;
    } catch (e) {
      console.error('[cover-letter save]', e);
      return false;
    }
  }, [jobId, letter.id, letter.name, mutateAsync, queryClient, saved]);

  const { hasPendingSave, flush, cancel, status } = useDebouncedAutosave({
    isDirty,
    enabled: true,
    save,
    delayMs: 1500,
    revision: now,
    quiet: true,
  });

  useEffect(() => {
    if (!isDirty && !hasPendingSave) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasPendingSave, isDirty]);

  const exit = () => router.push('/documents?tab=cover-letters');

  async function back() {
    setLeaving(true);
    const ok = await flush();
    setLeaving(false);
    if (ok) exit();
    else setAsking(true);
  }

  const run = useCallback(
    (format: ExportFormat) => {
      const { template_id: templateId, content, ...row } = toRow(latest.current);
      const words = Object.fromEntries(Object.entries(row).map(([key, value]) => [key, value ?? '']));
      return exportCoverLetter({ id: letter.id, templateId, content, accent_color: colour, ...words }, format);
    },
    [colour, letter.id]
  );
  const { download, busy, canPdf, canWord } = useDocumentDownload(run);

  async function rewrite(wish: RewriteWish) {
    const before = latest.current.content;
    if (before.trim().length < 50) {
      toast('Write a few sentences first, then we can improve them.', 'error');
      return;
    }
    setRewriting(true);
    try {
      const res = await fetch('/api/cover-letter/enhance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: before,
          targetRole: fields.job.trim() || undefined,
          targetCompany: fields.company.trim() || undefined,
          tone: wish.tone,
          length: wish.length,
          specificEmphasis: wish.highlight.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { content?: string; error?: string };
      if (!res.ok || !data.content) {
        toast(
          data.error === 'INSUFFICIENT_CREDITS'
            ? 'You don’t have enough credits for this.'
            : 'We couldn’t rewrite it. Your letter hasn’t changed.',
          'error'
        );
        return;
      }
      setContent(data.content);
      void invalidateCreditQueries(queryClient);
      toast('Your letter is rewritten.', 'success', { label: 'Undo', onClick: () => setContent(before) });
    } catch {
      toast('We couldn’t rewrite it. Your letter hasn’t changed.', 'error');
    } finally {
      setRewriting(false);
    }
  }

  const title = [fields.job, fields.company].map((t) => t.trim()).filter(Boolean).join(', ') || letter.name || 'Cover letter';

  return createPortal(
    <div className="pe" data-letter>
      <header className="pe-top">
        <button
          type="button"
          className="pe-tool"
          aria-label="Back to Documents"
          title="Back to Documents"
          disabled={leaving}
          onClick={() => void back()}
        >
          <ChevronLeft aria-hidden />
        </button>
        <div className="pe-title">
          <h1 title={title}>{title}</h1>
          <div className="pe-status" role="status">
            {status === 'error' && isDirty ? (
              <>
                Not saved
                <button type="button" onClick={() => void flush()}>
                  Try again
                </button>
              </>
            ) : isDirty || hasPendingSave ? (
              'Saving…'
            ) : (
              'Saved'
            )}
          </div>
        </div>
        <button
          type="button"
          className="pe-tool"
          aria-label="Undo"
          title="Undo"
          disabled={!history.canUndo}
          onClick={history.undo}
        >
          <Undo2 aria-hidden />
        </button>
        <button
          type="button"
          className="pe-tool"
          aria-label="Redo"
          title="Redo"
          disabled={!history.canRedo}
          onClick={history.redo}
        >
          <Redo2 aria-hidden />
        </button>
        <DownloadMenu busy={busy} canPdf={canPdf} canWord={canWord} onPick={download} triggerClass="pe-primary" />
      </header>

      <div className="pe-work">
        <div className="pe-stage">
          <main className="pe-desk">
            {failed ? (
              <p className="pe-caption" role="alert" style={{ margin: '0 0 14px' }}>
                The page couldn’t be updated. Your text is safe.{' '}
                <button type="button" className="pe-inline" onClick={retry}>
                  Try again
                </button>
              </p>
            ) : null}
            <LetterPage
              src={src}
              outdated={page?.text !== fields.content}
              editable={!phone}
              onPages={setPages}
              typing={{ onText: setContent, onUndo: history.undo, onRedo: history.redo }}
            />
            <p className="pe-caption">
              {pages > 1 ? `${pages} pages, ` : ''}A4. What you see here is what downloads as PDF.
            </p>
          </main>
        </div>
        <LetterPanel
          phone={phone}
          fields={fields}
          onChange={change}
          colour={colour}
          onColour={(hex) => {
            setColour(hex);
            try {
              window.localStorage.setItem(colourKey(letter.id), hex);
            } catch {
              /* the choice lasts until the page is closed */
            }
          }}
          templates={templates}
          tier={tier}
          rewriting={rewriting}
          onRewrite={(wish) => void rewrite(wish)}
          wish={{
            tone: (letter.tone as CoverLetterTone | null) ?? 'professional',
            length: (letter.length as CoverLetterLength | null) ?? 'medium',
            highlight: '',
          }}
        />
      </div>

      <UnsavedLeaveModal
        isOpen={asking}
        onClose={() => setAsking(false)}
        onDiscard={() => {
          cancel();
          exit();
        }}
        onSaveAndLeave={() => void back()}
        saving={leaving}
        entityLabel="letter"
      />
    </div>,
    document.body
  );
}
