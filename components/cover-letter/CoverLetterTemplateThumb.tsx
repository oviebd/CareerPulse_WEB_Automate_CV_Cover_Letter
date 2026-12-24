'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import {
  DOCUMENT_PREVIEW_WIDTH,
  DOCUMENT_PREVIEW_A4_HEIGHT,
} from '@/components/shared/DocumentPrintPreviewFrame';

/** Cover letter templates use body width 210mm — force 794px for iframe previews. */
function injectCoverLetterPreviewOverrides(iframe: HTMLIFrameElement): void {
  try {
    const doc = iframe.contentDocument;
    if (!doc?.head) return;
    if (doc.getElementById('__cl-preview-overrides')) return;
    const style = doc.createElement('style');
    style.id = '__cl-preview-overrides';
    style.textContent = [
      'html{height:auto!important;overflow:hidden!important;',
      'margin:0!important;padding:0!important;',
      'color-scheme:light!important;background:#fff!important;}',
      'body{box-sizing:border-box!important;width:794px!important;',
      'min-height:0!important;height:auto!important;overflow:visible!important;',
      'background:#fff!important;color:#0f172a!important;}',
    ].join('');
    doc.head.appendChild(style);
  } catch {
    // ignore
  }
}

function CoverLetterSampleThumb({
  templateId,
  accent,
  name,
  className,
}: {
  templateId: string;
  accent: string;
  name: string;
  className?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.2);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      if (w > 0) setScale(w / DOCUMENT_PREVIEW_WIDTH);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const src = `/api/cover-letter/preview-html?template_id=${encodeURIComponent(
    templateId
  )}&sample=1&accent=${encodeURIComponent(accent)}`;

  return (
    <div
      className={cn(
        'relative aspect-[210/297] w-full overflow-hidden bg-[var(--color-document-paper-well)] p-2',
        className
      )}
    >
      <div
        ref={wrapRef}
        className="relative h-full w-full overflow-hidden rounded-sm bg-[var(--color-document-paper)]"
        style={{ boxShadow: 'var(--shadow-document-paper)' }}
      >
        <div
          className="pointer-events-none absolute left-0 top-0 origin-top-left"
          style={{
            width: DOCUMENT_PREVIEW_WIDTH,
            height: DOCUMENT_PREVIEW_A4_HEIGHT,
            transform: `scale(${scale})`,
          }}
        >
          <iframe
            src={src}
            className="block h-full w-full border-0 bg-[var(--color-document-paper)]"
            width={DOCUMENT_PREVIEW_WIDTH}
            height={DOCUMENT_PREVIEW_A4_HEIGHT}
            title={`${name} preview`}
            loading="lazy"
            onLoad={(e) => {
              injectCoverLetterPreviewOverrides(e.currentTarget);
            }}
          />
        </div>
      </div>
      <div className="absolute inset-0 z-10" />
    </div>
  );
}

/** The first page of a letter template, with sample text. */
export function CoverLetterTemplateThumb({
  templateId,
  accent,
  name,
  className,
}: {
  templateId: string;
  accent: string;
  name: string;
  className?: string;
}) {
  return (
    <CoverLetterSampleThumb
      templateId={templateId}
      accent={accent}
      name={name}
      className={className}
    />
  );
}
