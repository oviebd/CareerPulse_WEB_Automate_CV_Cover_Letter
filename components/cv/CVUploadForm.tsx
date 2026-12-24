'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/useAuthStore';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { UploadArrow } from '@/components/app/parts';
import { useToast } from '@/components/ui/toast';
import { useCVProfile } from '@/hooks/useCV';
import { invalidateCreditQueries } from '@/hooks/useCredits';
import { useSubscription } from '@/hooks/useSubscription';
import { uploadFileWithProgress, createSignedUploadUrl, removeUploadedFile } from '@/lib/file-upload-client';
import { isAllowedCvFile } from '@/lib/cv-file';
import { writeCvDraftFromUnknown } from '@/lib/cv-draft-storage';
import type { CVProfile } from '@/types';

const MAX = 10 * 1024 * 1024;

const EXTRACT_ERROR_HINT: Record<string, string> = {
  Unauthorized: 'You’ve been signed out. Please log in again.',
  fileUrl_required: 'We couldn’t read the file. Please upload it again.',
  file_fetch_failed: 'We couldn’t read the file. Please upload it again.',
  fileBase64_required: 'We couldn’t read the file. Please try again.',
  invalid_file_type: 'That doesn’t look like a PDF or Word file.',
  pdf_parse_failed: 'We couldn’t find any text in this file. Try saving it as a new PDF or Word file.',
  empty_document: 'This file looks like a scan or a picture. Please use one with text you can select.',
  missing_api_key: 'We can’t read CVs right now. You can start a blank CV instead.',
  ai_extract_failed: 'We couldn’t make sense of this CV. Try again, or start a blank CV.',
  extraction_failed: 'That didn’t work. Try again, or start a blank CV.',
  save_failed: 'We couldn’t save your CV. Please try again.',
  file_too_large: 'That file is too big. The limit is 10 MB.',
  RATE_LIMIT: 'That’s a lot of tries. Wait a minute, then try again.',
};

export function CVUploadForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);
  const { toast } = useToast();
  const { data: existing } = useCVProfile();
  const { limits } = useSubscription();
  const [phase, setPhase] = useState<
    'idle' | 'uploading' | 'analysing' | 'complete'
  >('idle');
  const [showOverwrite, setShowOverwrite] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [over, setOver] = useState(false);

  function reportError(message: string) {
    console.error('[CV upload]', message);
    setErrorMessage(message);
  }

  async function runUpload(file: File, force: boolean) {
    setErrorMessage(null);
    setUploadProgress(0);
    setPhase('uploading');
    try {
      if (!userId) {
        reportError('You’ve been signed out. Please log in again.');
        setPhase('idle');
        setUploadProgress(0);
        router.push('/login?returnTo=%2Fcv%2Fupload');
        return;
      }

      const ext = file.name.split('.').pop()?.toLowerCase();
      const path = `${userId}/${Date.now()}.${ext === 'docx' ? 'docx' : 'pdf'}`;
      let canDeleteFromStorage = false;

      const { error: upErr } = await uploadFileWithProgress(
        'cv-uploads',
        path,
        file,
        { cacheControl: '3600', upsert: true },
        (p) => setUploadProgress(p)
      );
      if (upErr) {
        console.error('[CV upload]', upErr.message);
        reportError('We couldn’t upload your file. Please try again.');
        setPhase('idle');
        setUploadProgress(0);
        return;
      }

      canDeleteFromStorage = true;

      const { signedUrl, error: signErr } = await createSignedUploadUrl('cv-uploads', path, 3600);
      if (signErr || !signedUrl) {
        console.error('createSignedUrl', signErr);
        reportError('We couldn’t upload your file. Please try again.');
        setPhase('idle');
        setUploadProgress(0);
        if (canDeleteFromStorage) {
          try {
            await removeUploadedFile('cv-uploads', path);
          } catch (delErr) {
            console.warn('cv-uploads remove failed', delErr);
          }
        }
        return;
      }

      setPhase('analysing');

      try {
        let res: Response;
        try {
          res = await fetch('/api/extract', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ fileUrl: signedUrl, force }),
          });
        } catch (e) {
          console.error('[CV upload]', e);
          reportError('We couldn’t reach CareerPulse. Check your connection and try again.');
          setPhase('idle');
          setUploadProgress(0);
          return;
        }

        const raw = await res.text();
        let json: { error?: string; detail?: string; cvProfile?: CVProfile } = {};
        try {
          json = raw
            ? (JSON.parse(raw) as { error?: string; detail?: string; cvProfile?: CVProfile })
            : {};
        } catch {
          console.error('[CV upload]', res.status, raw.slice(0, 280));
          reportError('That didn’t work. Please try again.');
          setPhase('idle');
          setUploadProgress(0);
          return;
        }

        if (!res.ok) {
          const hint =
            (json.error && EXTRACT_ERROR_HINT[json.error]) ||
            'That didn’t work. Try again, or start a blank CV.';
          if (json.detail) console.error('[CV upload]', json.detail);
          reportError(hint);
          setPhase('idle');
          setUploadProgress(0);
          if (json.error === 'Unauthorized') {
            router.push('/login');
          }
          return;
        }

        if (json.cvProfile) {
          writeCvDraftFromUnknown(json.cvProfile, {
            forceOverwrite: force,
            emitEvent: true,
          });
          queryClient.setQueryData(
            ['cv-profile', userId, 'latest'],
            json.cvProfile
          );
        }

        setPhase('complete');
        setUploadProgress(100);
        invalidateCreditQueries(queryClient);
        toast('Check your details, then press Save.', 'success');
        router.push('/cv/edit');
        router.refresh();
      } finally {
        // Don't keep user PDFs in storage.
        if (canDeleteFromStorage) {
          try {
            await removeUploadedFile('cv-uploads', path);
          } catch (delErr) {
            // Don't block the UX if deletion fails.
            console.warn('cv-uploads remove failed', delErr);
          }
        }
      }
    } catch (e) {
      console.error('[CV upload]', e);
      reportError('Something went wrong. Please try again.');
      setPhase('idle');
      setUploadProgress(0);
    }
  }

  function onPick(f: File | null) {
    if (!f) return;
    if (f.size > MAX) {
      setErrorMessage('That file is too big. The limit is 10 MB.');
      return;
    }
    if (!isAllowedCvFile(f)) {
      setErrorMessage('Please choose a PDF or Word (.docx) file.');
      return;
    }
    setErrorMessage(null);
    setSelectedFile(f);
    if (existing && limits.cvUploads === 1) {
      setShowOverwrite(true);
      return;
    }
    void runUpload(f, false);
  }

  const busy = phase !== 'idle';

  return (
    <div className="cp-rise" style={{ animationDelay: '.1s' }}>
      {busy ? (
        <div role="status" className="cp-empty min-h-[320px] justify-center">
          <p className="cp-h2">
            {phase === 'uploading'
              ? 'Uploading your file…'
              : phase === 'analysing'
                ? 'Reading your CV…'
                : 'Got it. Opening the editor…'}
          </p>
          <span className={`cp-bar my-2.5 w-[min(320px,100%)] ${phase === 'analysing' ? 'cp-bar-busy' : ''}`}>
            <span
              style={{ width: `${phase === 'uploading' ? uploadProgress * 0.4 : phase === 'analysing' ? 85 : 100}%` }}
            />
          </span>
          <p className="cp-soft">This can take up to a minute.</p>
        </div>
      ) : (
        <label
          className="drop"
          data-over={over || undefined}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            onPick(e.dataTransfer.files?.[0] ?? null);
          }}
        >
          <input
            type="file"
            aria-label="Choose your CV"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={(e) => {
              onPick(e.target.files?.[0] ?? null);
              e.target.value = '';
            }}
          />
          <UploadArrow />
          <b>{over ? 'Drop it here' : 'Choose a file'}</b>
          <span>Or drop it here. PDF or Word, up to 10 MB.</span>
        </label>
      )}

      {errorMessage ? (
        <p role="alert" className="cp-problem mt-5">
          {errorMessage}
        </p>
      ) : null}

      <Modal isOpen={showOverwrite} onClose={() => setShowOverwrite(false)} title="Replace your uploaded CV?">
        <p className="cp-soft">
          Your plan keeps one uploaded CV. The new file takes the place of the details you have now.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button
            onClick={() => {
              if (selectedFile) void runUpload(selectedFile, true);
              setShowOverwrite(false);
            }}
          >
            Replace it
          </Button>
          <Button variant="secondary" onClick={() => setShowOverwrite(false)}>
            Keep what I have
          </Button>
        </div>
      </Modal>
    </div>
  );
}
