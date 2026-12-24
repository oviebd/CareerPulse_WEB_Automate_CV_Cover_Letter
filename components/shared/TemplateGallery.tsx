'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export interface Look {
  id: string;
  name: string;
  text: string;
  /** The words beside the name. */
  tag: string;
  tone?: 'good' | 'blue';
  /** One more line in the large view. */
  note?: string;
}

const COLOURS = [
  ['Azure', '#2563EB'],
  ['Teal', '#0F766E'],
  ['Violet', '#6D3FD1'],
  ['Berry', '#A8264E'],
  ['Ink', '#20242C'],
] as const;

export function ColourDots({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  return (
    <div className="look-dots" role="group" aria-label="Colour">
      {COLOURS.map(([label, hex]) => (
        <button
          key={hex}
          type="button"
          aria-label={label}
          aria-pressed={value === hex}
          style={{ '--dot': hex } as React.CSSProperties}
          onClick={() => onChange(hex)}
        >
          <span />
        </button>
      ))}
    </div>
  );
}

/** Tiles to pick a template from. A tap opens it large, with its buttons. */
export function TemplateGallery({
  looks,
  page,
  actions,
}: {
  looks: Look[];
  page: (look: Look) => ReactNode;
  actions: (look: Look) => ReactNode;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const close = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const at = looks.findIndex((l) => l.id === openId);
  const big = looks[at];
  const isOpen = Boolean(big);

  const step = (n: number) => setOpenId(looks[(at + n + looks.length) % looks.length].id);
  const latestStep = useRef(step);
  latestStep.current = step;

  useEffect(() => {
    if (!isOpen) return;
    opener.current = document.activeElement as HTMLElement | null;
    close.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('.cp-dialog')) return;
      if (e.key === 'Escape') setOpenId(null);
      if (e.key === 'ArrowRight') latestStep.current(1);
      if (e.key === 'ArrowLeft') latestStep.current(-1);
    };
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('keydown', key);
      document.body.style.overflow = overflow;
      opener.current?.focus();
    };
  }, [isOpen]);

  return (
    <>
      <div className="looks cp-rise" style={{ animationDelay: '.14s' }}>
        {looks.map((look) => (
          <button key={look.id} type="button" onClick={() => setOpenId(look.id)}>
            <span className="cp-tile">
              <span className="cp-sheet">{page(look)}</span>
            </span>
            <span className="look-text">
              <span>
                {look.name}
                <small data-tone={look.tone}>{look.tag}</small>
              </span>
              <p className="cp-small">{look.text}</p>
            </span>
          </button>
        ))}
      </div>
      {big
        ? createPortal(
            <div className="look-big" role="dialog" aria-modal="true" aria-label={`${big.name} template`}>
              <div className="look-big-in">
                <div className="look-big-page" key={big.id}>
                  <div className="cp-sheet">{page(big)}</div>
                </div>
                <div className="look-big-text">
                  <h2 className="cp-title" data-size="small">
                    {big.name}
                  </h2>
                  <p className="text-[19px]">{big.text}</p>
                  {big.note ? <p className="cp-soft">{big.note}</p> : null}
                  <div className="cp-title-actions mt-2.5">{actions(big)}</div>
                  <div className="flex gap-2">
                    <button type="button" className="cp-btn" data-kind="plain" data-size="small" onClick={() => step(-1)}>
                      Previous
                    </button>
                    <button type="button" className="cp-btn" data-kind="plain" data-size="small" onClick={() => step(1)}>
                      Next
                    </button>
                  </div>
                </div>
              </div>
              <button
                ref={close}
                type="button"
                className="look-big-close"
                aria-label="Close preview"
                onClick={() => setOpenId(null)}
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>,
            document.body
          )
        : null}
    </>
  );
}
