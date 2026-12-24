'use client';

import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { CV_PHOTO_ACCEPT, useCvPhotoUpload } from '@/hooks/useCvPhotoUpload';

type Props = {
  photoUrl: string | null | undefined;
  onPhotoUrl: (url: string | null) => void;
};

export function CVPhotoField({ photoUrl, onPhotoUrl }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { upload, busy, error: err } = useCvPhotoUpload();

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    const url = file && (await upload(file));
    if (url) onPhotoUrl(url);
  }

  return (
    <div>
      <p className="mb-1 block text-sm font-medium text-[var(--color-secondary)]">Profile photo</p>
      <div className="flex flex-wrap items-start gap-4">
        <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)]">
          {photoUrl ? (
            <img src={photoUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="text-xs text-[var(--color-muted)]">No photo</span>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <input
            ref={inputRef}
            type="file"
            accept={CV_PHOTO_ACCEPT}
            className="hidden"
            onChange={(e) => void onFile(e)}
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={busy}
            onClick={() => inputRef.current?.click()}
          >
            {photoUrl ? 'Replace photo' : 'Upload photo'}
          </Button>
          {photoUrl ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => onPhotoUrl(null)}>
              Remove photo
            </Button>
          ) : null}
        </div>
      </div>
      {err ? <p className="mt-2 text-xs text-[var(--color-danger)]">{err}</p> : null}
      <p className="mt-1 text-xs text-[var(--color-muted)]">JPEG, PNG or WebP, max 2MB.</p>
    </div>
  );
}
