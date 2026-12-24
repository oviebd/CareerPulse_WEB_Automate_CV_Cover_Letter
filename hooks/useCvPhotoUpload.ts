'use client';

import { useCallback, useState } from 'react';
import { uploadFileWithProgress } from '@/lib/file-upload-client';
import { useAuthStore } from '@/stores/useAuthStore';

export const CV_PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp';

/** Uploads a CV photo. `upload` gives its address, or null with `error` set. */
export function useCvPhotoUpload() {
  const userId = useAuthStore((s) => s.user?.id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = useCallback(
    async (file: File): Promise<string | null> => {
      const fail = (message: string) => {
        setError(message);
        return null;
      };
      if (!file.type.startsWith('image/')) return fail('Please choose a JPEG, PNG, or WebP image.');
      if (file.size > 2 * 1024 * 1024) return fail('Image must be 2MB or smaller.');
      if (!userId) return fail('You need to be signed in.');
      setError(null);
      setBusy(true);
      try {
        const ext =
          file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
        const { error: uploadError, publicUrl } = await uploadFileWithProgress(
          'cv-photos',
          `${userId}/cv-photo-${Date.now()}.${ext}`,
          file,
          { cacheControl: '3600', upsert: true },
          () => {}
        );
        if (uploadError) return fail(uploadError.message);
        return publicUrl || fail('Could not get public URL for photo.');
      } finally {
        setBusy(false);
      }
    },
    [userId]
  );

  return { upload, busy, error };
}
