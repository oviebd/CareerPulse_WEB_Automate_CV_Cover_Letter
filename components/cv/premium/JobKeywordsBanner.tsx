'use client';

import { isKeywordPresentInCv } from '@/lib/cv-keyword-presence';
import type { CVData } from '@/types';

/** The words the job asks for, and which of them the CV already has. */
export function JobKeywordsBanner({
  keywords,
  cv,
  embedded = false,
}: {
  keywords: string[];
  cv: CVData;
  /** Leaves out the panel when it already sits inside one. */
  embedded?: boolean;
}) {
  if (!keywords.length) return null;
  const rows = keywords.map((word) => ({ word, found: isKeywordPresentInCv(word, cv) }));

  return (
    <div className={embedded ? undefined : 'cp-panel !p-6'}>
      <p className="font-semibold" aria-live="polite">
        {rows.filter((r) => r.found).length} of {rows.length} words from the job are in your CV
      </p>
      <p className="cp-small mt-1">Add the others where they’re true for you.</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {rows.map(({ word, found }, i) => (
          <li key={`${i}-${word}`} className="cp-tag" data-tone={found ? 'good' : undefined}>
            {found ? '✓ ' : ''}
            {word}
            <span className="sr-only">{found ? ', in your CV' : ', not in your CV yet'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
