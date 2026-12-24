'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

/** Logical width — matches export / PDF pipeline (A4 at 96 dpi). */
export const DOCUMENT_PREVIEW_WIDTH = 794;
/** Fallback height used before content is measured. */
export const DOCUMENT_PREVIEW_A4_HEIGHT = 1123;

const HEIGHT_MEASURE_BUFFER = 4;
const MIN_PREVIEW_HEIGHT = 200;

export type DocumentPreviewMetrics = {
  contentHeight: number;
  scale: number;
  visualHeight: number;
  /** Pages in a paged preview (see src/templates/shared/paginate.js); 1 otherwise. */
  pageCount: number;
  /** On-screen distance from the top of one page to the top of the next. */
  pageStride: number;
};

type Props = {
  /** Full URL for the preview iframe (GET sample, blob:, or srcDoc via blob). */
  src: string | null;
  title: string;
  className?: string;
  isLoading?: boolean;
  /**
   * `document` — natural content height; parent provides scroll (editors, result page).
   * `thumbnail` — fixed viewport clip for template cards.
   */
  variant?: 'document' | 'thumbnail';
  /** Clip height when variant is `thumbnail`. */
  thumbnailHeight?: number | string;
  /** 100 = fit container width. */
  zoom?: number;
  onMetricsChange?: (metrics: DocumentPreviewMetrics) => void;
  /** Run after iframe load to patch template CSS before measuring. */
  injectOverrides?: (iframe: HTMLIFrameElement) => void;
};

type PagedPreview = { count: number; width: number; stride: number };

/** Page layout reported by paginate.js, or null for a continuous preview. */
function readPages(iframe: HTMLIFrameElement | null): PagedPreview | null {
  try {
    const data = iframe?.contentDocument?.documentElement.dataset;
    if (!data?.pageCount) return null;
    return {
      count: Number(data.pageCount),
      width: Number(data.pageWidth),
      stride: Number(data.pageStride),
    };
  } catch {
    return null; // cross-origin
  }
}

/** True until a paged preview has been split; its height means nothing before that. */
function isPaginating(iframe: HTMLIFrameElement): boolean {
  try {
    const win = iframe.contentWindow as (Window & { __PAGES__?: unknown }) | null;
    return Boolean(win?.__PAGES__) && !readPages(iframe);
  } catch {
    return false;
  }
}

function measureIframeContentHeight(iframe: HTMLIFrameElement): number {
  try {
    const doc = iframe.contentDocument;
    if (!doc?.documentElement) return DOCUMENT_PREVIEW_A4_HEIGHT;
    const prevH = iframe.style.height;
    iframe.style.height = '10000px';
    void iframe.offsetHeight;
    try {
      const body = doc.body;
      const bodyRect = body?.getBoundingClientRect();
      // Measure only the body — NOT documentElement. The <html> element fills
      // the iframe viewport (10 000 px during the probe), so root.scrollHeight
      // is always the probe height regardless of actual content.  body.scrollHeight
      // correctly reflects the rendered content including padding and overflow.
      const h = Math.max(
        body?.scrollHeight ?? 0,
        body?.offsetHeight ?? 0,
        bodyRect ? Math.ceil(bodyRect.height) : 0,
        MIN_PREVIEW_HEIGHT
      );
      return Math.ceil(h) + (readPages(iframe) ? 0 : HEIGHT_MEASURE_BUFFER);
    } finally {
      iframe.style.height = prevH;
    }
  } catch {
    return DOCUMENT_PREVIEW_A4_HEIGHT;
  }
}

/**
 * Scales a document preview iframe to the container width.
 * In `document` mode the frame grows to full content height so a parent scroll
 * container can reveal multi-page documents.
 */
export function DocumentPrintPreviewFrame({
  src,
  title,
  className,
  isLoading = false,
  variant = 'document',
  thumbnailHeight = 300,
  zoom = 100,
  onMetricsChange,
  injectOverrides,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const iframeDocRoRef = useRef<ResizeObserver | null>(null);
  const [baseScale, setBaseScale] = useState(0.2);
  const [contentHeight, setContentHeight] = useState(MIN_PREVIEW_HEIGHT);
  const [docWidth, setDocWidth] = useState(DOCUMENT_PREVIEW_WIDTH);

  const zoomFactor = zoom / 100;
  // Read through a ref: callbacks held by the iframe's observers outlive a render.
  const zoomFactorRef = useRef(zoomFactor);
  zoomFactorRef.current = zoomFactor;
  const scale = baseScale * zoomFactor;
  const visualHeight = contentHeight * scale;
  const isThumbnail = variant === 'thumbnail';

  const emitMetrics = useCallback(
    (height: number, base: number) => {
      const pages = readPages(iframeRef.current);
      const s = base * zoomFactorRef.current;
      onMetricsChange?.({
        contentHeight: height,
        scale: s,
        visualHeight: height * s,
        pageCount: pages?.count ?? 1,
        pageStride: (pages?.stride ?? height) * s,
      });
    },
    [onMetricsChange]
  );

  const measure = useCallback(() => {
    const iframe = iframeRef.current;
    const wrapWidth = wrapRef.current?.clientWidth ?? 0;
    if (!iframe || !wrapWidth || isPaginating(iframe)) return;
    const height = measureIframeContentHeight(iframe);
    const width = readPages(iframe)?.width ?? DOCUMENT_PREVIEW_WIDTH;
    setContentHeight(height);
    setDocWidth(width);
    setBaseScale(wrapWidth / width);
    emitMetrics(height, wrapWidth / width);
  }, [emitMetrics]);

  const scheduleMeasure = useCallback(() => {
    measure();
    requestAnimationFrame(measure);
    requestAnimationFrame(() => requestAnimationFrame(measure));
    window.setTimeout(measure, 80);
    window.setTimeout(measure, 400);
    window.setTimeout(measure, 900);
  }, [measure]);

  useEffect(() => {
    return () => {
      iframeDocRoRef.current?.disconnect();
      iframeDocRoRef.current = null;
    };
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      if (w > 0) {
        const base = w / docWidth;
        setBaseScale(base);
        emitMetrics(contentHeight, base);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [contentHeight, docWidth, emitMetrics]);

  useEffect(() => {
    const w = wrapRef.current?.clientWidth ?? 0;
    if (w > 0) emitMetrics(contentHeight, w / docWidth);
  }, [zoom, contentHeight, docWidth, emitMetrics]);

  const onIframeLoad = useCallback(() => {
    const iframe = iframeRef.current;
    iframeDocRoRef.current?.disconnect();
    iframeDocRoRef.current = null;
    if (!iframe) return;

    injectOverrides?.(iframe);
    scheduleMeasure();

    try {
      const doc = iframe.contentDocument;
      if (!doc?.body) return;
      const ro = new ResizeObserver(measure);
      ro.observe(doc.body);
      ro.observe(doc.documentElement);
      iframeDocRoRef.current = ro;
      if (typeof doc.fonts?.ready?.then === 'function') {
        void doc.fonts.ready.then(() => {
          injectOverrides?.(iframe);
          scheduleMeasure();
        });
      }
    } catch {
      // ignore cross-origin
    }
  }, [injectOverrides, measure, scheduleMeasure]);

  return (
    <div ref={wrapRef} className={cn('w-full', className)}>
      <div
        className={cn(
          'relative w-full bg-[var(--color-surface-2)]',
          isThumbnail ? 'overflow-hidden rounded-t-lg' : 'rounded-lg'
        )}
        style={
          isThumbnail
            ? {
                minHeight: src ? undefined : MIN_PREVIEW_HEIGHT,
                height: src ? thumbnailHeight : undefined,
              }
            : {
                minHeight: src ? undefined : MIN_PREVIEW_HEIGHT,
                height: src ? visualHeight : undefined,
              }
        }
      >
        {src ? (
          <div
            className="absolute left-0 top-0 origin-top-left"
            style={{
              width: docWidth,
              height: contentHeight,
              transform: `scale(${scale})`,
            }}
          >
            <iframe
              ref={iframeRef}
              title={title}
              src={src}
              className="pointer-events-none block max-w-none border-0 bg-white"
              width={docWidth}
              height={contentHeight}
              onLoad={onIframeLoad}
            />
          </div>
        ) : (
          <div className="flex min-h-[200px] items-center justify-center text-xs text-[var(--color-muted)]">
            Loading preview…
          </div>
        )}
        {isLoading && src ? (
          <div className="absolute inset-0 flex items-center justify-center bg-[var(--color-preview-overlay)] backdrop-blur-[1px]">
            <span className="rounded-md bg-[var(--color-surface)] px-2 py-1 text-xs font-medium text-[var(--color-muted)] shadow-sm">
              Updating…
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
