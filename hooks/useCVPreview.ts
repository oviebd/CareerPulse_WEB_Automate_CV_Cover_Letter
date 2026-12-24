'use client';

import { useEffect, useRef, useState } from 'react';
import type { CVData } from '@/types';
import type { OnPageEditing } from '@/hooks/useOnPageEditing';
import { applyPreviewHtmlResponse, revokePreviewBlob } from '@/lib/preview-html-client';

/** Keeps the preview document in step with a CV. */
export function useCVPreview({
  cvData,
  templateId,
  accent,
  fontFamily,
  ready,
  delay,
  editing,
  phone,
  page,
}: {
  cvData: CVData | null;
  templateId: string | null | undefined;
  accent: string;
  fontFamily: string;
  ready: boolean;
  /** Wait after a change made in the form, in milliseconds. */
  delay: number;
  /** The text on the page can be edited. */
  editing: boolean;
  /** One long page as wide as the phone, instead of A4 pages. */
  phone: boolean;
  page: Pick<OnPageEditing, 'draft' | 'revision' | 'preview'>;
}) {
  const kind = editing ? (phone ? 'phone' : 'page') : 'preview';
  const [shown, setShown] = useState({ src: '', kind });
  const [previewBusy, setPreviewBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const urlRef = useRef<string | null>(null);
  const htmlRef = useRef<string | null>(null);
  const { draft, revision, preview } = page;

  useEffect(() => {
    if (!ready || !templateId || !cvData) return;
    // Also cancels a slower, older request, so it can never replace a newer page.
    const controller = new AbortController();
    const load = async () => {
      if (preview.hold()) return;
      if (!editing) setPreviewBusy(true);
      try {
        const res = await fetch('/api/cv/preview-html', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            template_id: templateId,
            accent_color: accent,
            editable: editing,
            draft: editing ? draft : undefined,
            phone: editing && phone,
            cv: {
              ...cvData,
              font_family: fontFamily,
              preferred_template_id: templateId,
              accent_color: accent,
            },
          }),
        });
        const html = await res.text();
        if (controller.signal.aborted || preview.hold()) return;
        setFailed(!res.ok);
        if (!res.ok) {
          preview.failed();
          if (!editing) {
            setShown({ src: '', kind });
            htmlRef.current = null;
          }
          return;
        }
        if (preview.takeTouched()) htmlRef.current = null;
        const { url } = await applyPreviewHtmlResponse(html, { urlRef, htmlRef });
        if (url) setShown({ src: url, kind });
      } catch {
        // A newer request took over, or the connection is gone; the last page stays.
        if (controller.signal.aborted) return;
        setFailed(true);
        preview.failed();
      } finally {
        if (!controller.signal.aborted) setPreviewBusy(false);
      }
    };
    const timer = window.setTimeout(() => void load(), preview.takeDelay(delay));
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [ready, templateId, cvData, accent, fontFamily, delay, editing, phone, kind, draft, revision, attempt, preview]);

  useEffect(() => () => revokePreviewBlob({ urlRef, htmlRef }), []);

  return {
    previewSrc: shown.src,
    /** For PageFrame: empty until there is a page made for the current kind of screen. */
    pageSrc: shown.kind === kind ? shown.src : '',
    previewBusy,
    /** Asks again after the last request failed; undefined when it worked. */
    retry: failed ? () => setAttempt((n) => n + 1) : undefined,
  };
}
