'use client';

import { useEffect, useState } from 'react';
import { createPreviewBlobUrl } from '@/lib/preview-html-client';

/** Object URL for preview HTML, revoked when the HTML changes or on unmount. */
export function usePreviewBlobUrl(html: string | null): string | null {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!html) {
      setUrl(null);
      return;
    }
    const next = createPreviewBlobUrl(html);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [html]);

  return url;
}
