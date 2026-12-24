'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { caretOffset, makeEditable, placeCaret, type LetterTyping } from './letter-dom';

/** A4 at 96 dpi, as in paginate.js. */
const PAGE_WIDTH = 794;
const PAGE_HEIGHT = 1123;

interface Shown {
  src: string;
  height: number;
  count: number;
  stride: number;
}

/** paginate.js splits the letter once fonts are ready. */
function whenSplit(doc: Document): Promise<void> {
  if (doc.documentElement.dataset.pageCount) return Promise.resolve();
  return new Promise((resolve) => {
    const observer = new MutationObserver(() => {
      if (!doc.documentElement.dataset.pageCount) return;
      observer.disconnect();
      resolve();
    });
    observer.observe(doc.documentElement, { attributes: true });
  });
}

/**
 * The letter to type on. A new version loads behind the current one and takes its
 * place once it is complete, with the caret where it was.
 */
export function LetterPage({
  src,
  outdated,
  editable,
  typing,
  onPages,
}: {
  src: string | null;
  /** The text has changed since `src` was drawn, so the next one will replace it. */
  outdated: boolean;
  editable: boolean;
  typing: LetterTyping;
  onPages: (count: number) => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [shown, setShown] = useState<Shown | null>(null);
  const boxes = useRef<HTMLElement[]>([]);
  const latest = useRef({ typing, src, outdated, onPages, editable });
  latest.current = { typing, src, outdated, onPages, editable };

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const onLoad = useCallback(async (iframe: HTMLIFrameElement, loaded: string) => {
    const doc = iframe.contentDocument;
    if (!doc?.body) return;
    await whenSplit(doc);
    const now = latest.current;
    if (now.src !== loaded || now.outdated || !iframe.isConnected) return;
    const next = now.editable ? makeEditable(doc, () => latest.current.typing) : [];
    const active = boxes.current.find((b) => b.isConnected && b.ownerDocument.activeElement === b && b.ownerDocument.hasFocus());
    const caret = active ? caretOffset(active) : null;
    boxes.current = next;
    const { dataset } = doc.documentElement;
    const count = Number(dataset.pageCount) || 1;
    setShown({
      src: loaded,
      count,
      stride: Number(dataset.pageStride) || PAGE_HEIGHT,
      height: doc.body.scrollHeight,
    });
    now.onPages(count);
    if (caret !== null) {
      requestAnimationFrame(() => {
        iframe.contentWindow?.focus();
        placeCaret(next, caret);
      });
    }
  }, []);

  const scale = Math.min(1, width / PAGE_WIDTH) || 0;
  const frames = [...new Set([shown?.src, src].filter((s): s is string => Boolean(s)))];

  return (
    <div ref={wrap} className="pe-frame" style={{ width: `min(100%, ${PAGE_WIDTH}px)` }}>
      <div className="pe-sheet" style={{ height: (shown?.height ?? PAGE_HEIGHT) * scale }}>
        {Array.from({ length: shown?.count ?? 1 }, (_, i) => (
          <div
            key={i}
            className="pe-paper"
            aria-hidden
            style={{ top: i * (shown?.stride ?? 0) * scale, height: PAGE_HEIGHT * scale }}
          />
        ))}
        {frames.map((frame) => {
          const current = frame === shown?.src;
          return (
            <iframe
              key={frame}
              src={frame}
              title={current ? (editable ? 'Your letter. Click the text to edit it.' : 'Your letter') : 'Loading your letter'}
              aria-hidden={!current}
              tabIndex={current ? undefined : -1}
              className="pe-doc"
              data-current={current || undefined}
              style={{
                width: PAGE_WIDTH,
                height: current && shown ? shown.height : PAGE_HEIGHT,
                transform: `scale(${scale})`,
              }}
              onLoad={(e) => {
                if (!current) void onLoad(e.currentTarget, frame);
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
