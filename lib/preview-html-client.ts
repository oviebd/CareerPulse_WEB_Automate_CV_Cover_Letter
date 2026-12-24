export type PreviewBlobRefs = {
  urlRef: { current: string | null };
  htmlRef: { current: string | null };
};

/**
 * Object URL for a preview document. A blob: page can't resolve the root-relative
 * /template-fonts/ URLs by itself, so it gets this site as its base.
 */
export function createPreviewBlobUrl(html: string): string {
  const withBase = html.replace(
    /<head>/i,
    (head) => `${head}<base href="${window.location.origin}/">`
  );
  return URL.createObjectURL(new Blob([withBase], { type: 'text/html;charset=utf-8' }));
}

export type ApplyPreviewHtmlResult = {
  applied: boolean;
  url: string | null;
};

/** Fetch HTML preview and update blob URL only when content changed (avoids iframe flash). */
export async function applyPreviewHtmlResponse(
  html: string,
  refs: PreviewBlobRefs
): Promise<ApplyPreviewHtmlResult> {
  if (refs.htmlRef.current === html && refs.urlRef.current) {
    return { applied: false, url: refs.urlRef.current };
  }
  refs.htmlRef.current = html;
  if (refs.urlRef.current) {
    URL.revokeObjectURL(refs.urlRef.current);
  }
  const url = createPreviewBlobUrl(html);
  refs.urlRef.current = url;
  return { applied: true, url };
}

export function revokePreviewBlob(refs: PreviewBlobRefs): void {
  if (refs.urlRef.current) {
    URL.revokeObjectURL(refs.urlRef.current);
    refs.urlRef.current = null;
  }
  refs.htmlRef.current = null;
}
