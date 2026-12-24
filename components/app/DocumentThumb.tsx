'use client';

import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { cvProfileToExportSnapshot } from '@/lib/cv-export-snapshot';
import { normalizeTemplateId } from '@/src/utils/cvDefaults';
import type { CoverLetter, CVProfile } from '@/types';

const WIDTH = 794;
const HEIGHT = 1123;

export type Doc = { cv: CVProfile } | { letter: CoverLetter } | { html: string };

export async function drawPage(doc: Doc): Promise<string> {
  if ('html' in doc) return doc.html;
  const res = await fetch('cv' in doc ? '/api/cv/preview-html' : '/api/cover-letter/preview-html', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(
      'cv' in doc
        ? {
            template_id: normalizeTemplateId(doc.cv.preferred_template_id ?? 'classic'),
            accent_color: doc.cv.accent_color ?? '#2563EB',
            cv: cvProfileToExportSnapshot(doc.cv),
          }
        : { cover_letter_id: doc.letter.id }
    ),
  });
  if (!res.ok) throw new Error('preview failed');
  return res.text();
}

/** The first page of a CV or letter, as it really looks. Drawn when it comes into view. */
export function DocumentThumb({ doc, className = '' }: { doc: Doc; className?: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const [scale, setScale] = useState(0);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const size = new ResizeObserver(() => setScale(el.clientWidth / WIDTH));
    const view = new IntersectionObserver(
      (entries) => entries.some((e) => e.isIntersecting) && setSeen(true),
      { rootMargin: '300px' }
    );
    size.observe(el);
    view.observe(el);
    return () => {
      size.disconnect();
      view.disconnect();
    };
  }, []);

  const item = 'cv' in doc ? doc.cv : 'letter' in doc ? doc.letter : null;
  const { data } = useQuery({
    queryKey: ['document-thumb', item?.id, item?.updated_at, 'html' in doc ? doc.html : ''],
    enabled: seen,
    queryFn: () => drawPage(doc),
    staleTime: Infinity,
    retry: 1,
  });

  return (
    <span ref={box} className={`cp-sheet ${className}`} style={{ aspectRatio: `${WIDTH} / ${HEIGHT}` }} aria-hidden>
      {data && scale ? (
        <iframe
          srcDoc={data}
          title=""
          tabIndex={-1}
          scrolling="no"
          width={WIDTH}
          height={HEIGHT}
          style={{
            display: 'block',
            maxWidth: 'none',
            border: 0,
            pointerEvents: 'none',
            transform: `scale(${scale})`,
            transformOrigin: '0 0',
          }}
        />
      ) : null}
    </span>
  );
}
