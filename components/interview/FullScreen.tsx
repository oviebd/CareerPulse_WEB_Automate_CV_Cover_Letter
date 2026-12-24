'use client';

import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import './interview.css';

/** A page with nothing but the question: used by the quiz and the mock interview. */
export function FullScreen({
  dark,
  closeLabel,
  onClose,
  progress,
  aside,
  children,
}: {
  dark?: boolean;
  closeLabel: string;
  onClose: () => void;
  /** 0 to 100. */
  progress: number;
  aside: ReactNode;
  children: ReactNode;
}) {
  return createPortal(
    <div className="prep-full cp-text" data-tone={dark ? 'dark' : undefined}>
      <header>
        <button type="button" className="cp-round" aria-label={closeLabel} title={closeLabel} onClick={onClose}>
          <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden>
            <path d="m3.5 3.5 9 9M12.5 3.5l-9 9" />
          </svg>
        </button>
        <span className="cp-bar" aria-hidden>
          <span style={{ width: `${progress}%` }} />
        </span>
        {aside}
      </header>
      <main>{children}</main>
    </div>,
    document.body
  );
}
