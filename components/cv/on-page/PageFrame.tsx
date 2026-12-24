'use client';

import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react';
import {
  attachOnPageEditing,
  type OnPageEditHandlers,
  type OnPageEditLayer,
} from '@/components/cv/on-page/on-page-edit-layer';
import type { LoadedPage } from '@/hooks/useOnPageEditing';

/** A4 at 96 dpi, as in paginate.js. */
const PAGE_WIDTH = 794;

interface Loaded {
  src: string;
  /** Size of the document in its own pixels. */
  width: number;
  height: number;
  /** Page heights and the distance between page tops; null for the phone layout. */
  pages: { count: number; stride: number } | null;
}

export interface PageFrameHandle {
  /** A place on the page, relative to the frame's top left corner. */
  toFrame: (rect: DOMRect) => { left: number; top: number; bottom: number; right: number };
}

interface PageFrameProps {
  src: string;
  phone: boolean;
  /** 1 is actual size. */
  zoom: number;
  /** The part of the screen that scrolls. */
  scrollRef: RefObject<HTMLElement>;
  handlers: OnPageEditHandlers;
  /** True while someone is typing: a page that just loaded must not take over now. */
  drop: () => boolean;
  onPage: (page: LoadedPage | null) => void;
  onPageCount: (count: number) => void;
  handleRef: Ref<PageFrameHandle>;
  /** Boxes that belong to a place on the page. */
  children?: ReactNode;
}

function whenReady(iframe: HTMLIFrameElement, phone: boolean): Promise<Document | null> {
  const doc = iframe.contentDocument;
  if (!doc?.body) return Promise.resolve(null);
  if (phone) return doc.fonts.ready.then(() => doc);
  if (doc.documentElement.dataset.pageCount) return Promise.resolve(doc);
  // paginate.js splits the CV once fonts are ready; until then positions mean nothing.
  return new Promise((resolve) => {
    const observer = new MutationObserver(() => {
      if (!doc.documentElement.dataset.pageCount) return;
      observer.disconnect();
      resolve(doc);
    });
    observer.observe(doc.documentElement, { attributes: true });
  });
}

/**
 * The CV page to edit on. A new version loads out of sight behind the current one
 * and takes its place once it is complete, so the page never flashes.
 */
export function PageFrame({
  src,
  phone,
  zoom,
  scrollRef,
  handlers,
  drop,
  onPage,
  onPageCount,
  handleRef,
  children,
}: PageFrameProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [wrapWidth, setWrapWidth] = useState(0);
  const [shown, setShown] = useState<Loaded | null>(null);
  const [waiting, setWaiting] = useState<string | null>(null);
  /** The new page looks different altogether, so it fades in. */
  const [fades, setFades] = useState(false);
  const layerRef = useRef<OnPageEditLayer | null>(null);
  const shownFrameRef = useRef<HTMLIFrameElement | null>(null);
  const waitingRef = useRef<string | null>(null);
  const sizeRef = useRef<ResizeObserver | null>(null);
  const props = useRef({ handlers, drop, onPage, onPageCount });
  props.current = { handlers, drop, onPage, onPageCount };

  useEffect(() => {
    if (!src) return;
    waitingRef.current = src;
    setWaiting(src);
  }, [src]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setWrapWidth(el.clientWidth));
    observer.observe(el);
    setWrapWidth(el.clientWidth);
    return () => observer.disconnect();
  }, []);

  useEffect(
    () => () => {
      layerRef.current?.detach();
      sizeRef.current?.disconnect();
      props.current.onPage(null);
    },
    []
  );

  const scale = !shown || phone ? 1 : Math.min(zoom, wrapWidth / shown.width);
  const scaleRef = useRef(scale);
  scaleRef.current = scale;

  const reveal = useCallback(
    (rect: DOMRect) => {
      const scroller = scrollRef.current;
      const wrap = wrapRef.current;
      if (!scroller || !wrap) return;
      const view = scroller.getBoundingClientRect();
      const top = wrap.getBoundingClientRect().top + rect.top * scaleRef.current;
      const bottom = top + rect.height * scaleRef.current;
      if (top >= view.top + 84 && bottom <= view.bottom - 24) return;
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      scroller.scrollBy({
        top: top - view.top - Math.min(120, view.height / 4),
        behavior: calm ? 'auto' : 'smooth',
      });
    },
    [scrollRef]
  );

  useImperativeHandle(handleRef, () => ({
    toFrame: (rect) => ({
      left: rect.left * scaleRef.current,
      right: rect.right * scaleRef.current,
      top: rect.top * scaleRef.current,
      bottom: rect.bottom * scaleRef.current,
    }),
  }));

  const onLoad = async (iframe: HTMLIFrameElement, loadedSrc: string) => {
    const doc = await whenReady(iframe, phone);
    if (!doc || waitingRef.current !== loadedSrc || !iframe.isConnected) return;
    waitingRef.current = null;
    if (props.current.drop()) {
      setWaiting(null);
      return;
    }
    const { dataset } = doc.documentElement;
    const count = Number(dataset.pageCount) || 1;
    const stride = Number(dataset.pageStride);
    const pages = phone ? null : { count, stride };
    const measure = () => doc.body.scrollHeight;
    const before = layerRef.current?.motion.snapshot();
    layerRef.current?.detach();
    sizeRef.current?.disconnect();
    const layer = attachOnPageEditing(iframe, () => props.current.handlers);
    setFades(!(before && layer?.motion.prepare(before)));
    layerRef.current = layer;
    shownFrameRef.current = iframe;
    setShown({
      src: loadedSrc,
      width: phone ? 0 : Number(dataset.pageWidth) || PAGE_WIDTH,
      height: measure(),
      pages,
    });
    setWaiting(null);
    if (phone) {
      sizeRef.current = new ResizeObserver(() =>
        setShown((s) => (s?.src === loadedSrc ? { ...s, height: measure() } : s))
      );
      sizeRef.current.observe(doc.body);
    }
    props.current.onPageCount(count);
    // After React has put the new page in place of the old one.
    requestAnimationFrame(() => {
      if (layerRef.current !== layer) return;
      if (layer) layer.motion.play(() => props.current.onPage({ layer, reveal }));
      else props.current.onPage(null);
    });
  };

  const width = phone ? wrapWidth : (shown?.width ?? PAGE_WIDTH);
  const frames = [...new Set([shown?.src, waiting].filter((s): s is string => Boolean(s)))];

  return (
    <div
      ref={wrapRef}
      className="pe-frame"
      data-phone={phone || undefined}
      style={phone ? undefined : { width: `calc(min(100%, ${PAGE_WIDTH}px) * ${zoom})` }}
    >
      <div
        className="pe-sheet"
        style={{
          width: width * scale,
          height: shown ? shown.height * scale : phone ? 480 : 1123 * scale,
        }}
      >
        {Array.from({ length: shown?.pages?.count ?? 1 }, (_, i) => (
          <div
            key={i}
            className="pe-paper"
            aria-hidden
            style={
              shown?.pages
                ? {
                    top: i * shown.pages.stride * scale,
                    height: (shown.pages.stride - 16) * scale,
                  }
                : { top: 0, height: '100%' }
            }
          />
        ))}
        {frames.map((frameSrc) => {
          const current = frameSrc === shown?.src;
          return (
            <iframe
              key={frameSrc}
              src={frameSrc}
              title={current ? 'Your CV. Click any text to edit it.' : 'Loading your CV'}
              aria-hidden={!current}
              tabIndex={current ? undefined : -1}
              className="pe-doc"
              data-current={current || undefined}
              data-fades={(current && fades) || undefined}
              style={{
                width,
                height: current && shown ? shown.height : 1123,
                transform: `scale(${scale})`,
              }}
              onLoad={(e) => {
                if (!current) void onLoad(e.currentTarget, frameSrc);
              }}
            />
          );
        })}
        {children}
      </div>
    </div>
  );
}
