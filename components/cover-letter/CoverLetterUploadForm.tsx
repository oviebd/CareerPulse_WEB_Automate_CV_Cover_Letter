'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/useAuthStore';
import { UploadArrow } from '@/components/app/parts';
import { useToast } from '@/components/ui/toast';
import { uploadFileWithProgress, createSignedUploadUrl, removeUploadedFile } from '@/lib/file-upload-client';
import { isAllowedCvFile } from '@/lib/cv-file';
import type { ExtractedCoverLetter } from '@/types';
import { defaultCoverLetterDisplayName } from '@/lib/cv-display-name';

const MAX = 10 * 1024 * 1024;

const EXTRACT_ERROR_HINT: Record<string, string> = {
  Unauthorized: 'You were signed out. Please sign in again.',
  fileUrl_required: 'The upload didn’t finish. Please try again.',
  file_fetch_failed: 'We couldn’t open the file. Please try again.',
  invalid_file_type: 'That file isn’t a PDF or Word document.',
  invalid_file_url: 'The upload didn’t finish. Please try again.',
  pdf_parse_failed: 'We couldn’t read the text in this file. Try saving it again as a PDF or Word document.',
  empty_document: 'We found no text in this file. A scan or photo won’t work, so please use the original.',
  RATE_LIMIT: 'That was a lot at once. Wait a minute, then try again.',
  file_too_large: 'That file is too big. The limit is 10 MB.',
  extraction_failed: 'That didn’t work. Try again, or paste your letter instead.',
};

type Props = {
  /**
   * When set, only extracts text and returns it (for Enhance Existing).
   * When omitted, creates a cover letter and opens the editor.
   */
  onExtracted?: (letter: ExtractedCoverLetter) => void;
};

export function CoverLetterUploadForm({ onExtracted }: Props) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);
  const { toast } = useToast();
  const [phase, setPhase] = useState<
    'idle' | 'uploading' | 'analysing' | 'complete'
  >('idle');
  const [over, setOver] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);

  function reportError(message: string) {
    console.error('[CL upload]', message);
    setErrorMessage(message);
  }

  async function runUpload(file: File) {
    setErrorMessage(null);
    setUploadProgress(0);
    setPhase('uploading');
    try {
      if (!userId) {
        reportError('You were signed out. Please sign in again.');
        setPhase('idle');
        setUploadProgress(0);
        router.push('/login?returnTo=%2Fcover-letters%2Fnew%2Fupload');
        return;
      }

      const ext = file.name.split('.').pop()?.toLowerCase();
      const path = `${userId}/cl-${Date.now()}.${ext === 'docx' ? 'docx' : 'pdf'}`;
      let canDeleteFromStorage = false;

      const { error: upErr } = await uploadFileWithProgress(
        'cv-uploads',
        path,
        file,
        { cacheControl: '3600', upsert: true },
        (p) => setUploadProgress(p)
      );
      if (upErr) {
        console.error('[CL upload]', upErr.message);
        reportError('The upload didn’t work. Please try again.');
        setPhase('idle');
        setUploadProgress(0);
        return;
      }

      canDeleteFromStorage = true;

      const { signedUrl, error: signErr } = await createSignedUploadUrl('cv-uploads', path, 3600);
      if (signErr || !signedUrl) {
        console.error('createSignedUrl', signErr);
        reportError('The upload didn’t finish. Please try again.');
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
          res = await fetch('/api/cover-letter/extract', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ fileUrl: signedUrl }),
          });
        } catch (e) {
          console.error('[CL upload]', e);
          reportError('We couldn’t reach the server. Check your connection and try again.');
          setPhase('idle');
          setUploadProgress(0);
          return;
        }

        const raw = await res.text();
        let json: {
          error?: string;
          detail?: string;
          letter?: ExtractedCoverLetter;
          preferred_template_id?: string;
        } = {};
        try {
          json = raw
            ? (JSON.parse(raw) as typeof json)
            : {};
        } catch {
          reportError('That didn’t work. Please try again.');
          setPhase('idle');
          setUploadProgress(0);
          return;
        }

        if (!res.ok || !json.letter) {
          const hint =
            (json.error && EXTRACT_ERROR_HINT[json.error]) ||
            'That didn’t work. Try again, or paste your letter instead.';
          if (json.detail) console.error('[CL upload]', json.detail);
          reportError(hint);
          setPhase('idle');
          setUploadProgress(0);
          if (json.error === 'Unauthorized') {
            router.push('/login');
          }
          return;
        }

        if (onExtracted) {
          onExtracted(json.letter);
          setPhase('complete');
          setUploadProgress(100);
          return;
        }

        const name = defaultCoverLetterDisplayName({
          applicantName: json.letter.applicant_name,
          jobTitle: json.letter.job_title,
          companyName: json.letter.company_name,
        }).slice(0, 200);

        const createRes = await fetch('/api/cover-letters', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name,
            content: json.letter.content,
            template_id: json.preferred_template_id ?? 'cl-classic',
            source_type: 'existing_cover_letter',
            company_name: json.letter.company_name,
            job_title: json.letter.job_title,
            applicant_name: json.letter.applicant_name,
            applicant_role: json.letter.applicant_role,
            applicant_email: json.letter.applicant_email,
            applicant_phone: json.letter.applicant_phone,
            applicant_location: json.letter.applicant_location,
          }),
        });
        if (!createRes.ok) {
          reportError('We couldn’t save the letter. Please try again.');
          setPhase('idle');
          setUploadProgress(0);
          return;
        }
        const created = (await createRes.json()) as { id: string };
        void queryClient.invalidateQueries({ queryKey: ['cover-letters'] });
        setPhase('complete');
        setUploadProgress(100);
        toast('Check your letter. It saves as you go.', 'success');
        router.push(`/cover-letters/${created.id}`);
      } finally {
        if (canDeleteFromStorage) {
          try {
            await removeUploadedFile('cv-uploads', path);
          } catch (delErr) {
            console.warn('cv-uploads remove failed', delErr);
          }
        }
      }
    } catch (e) {
      console.error('[CL upload]', e);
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
    void runUpload(f);
  }

  const busy = phase !== 'idle';

  return (
    <div>
      {busy ? (
        <div role="status" className="cp-empty min-h-[320px] justify-center">
          <p className="cp-h2">
            {phase === 'uploading'
              ? 'Uploading your file…'
              : phase === 'analysing'
                ? 'Reading your letter…'
                : 'Got it.'}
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
            aria-label="Choose your letter"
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
    </div>
  );
}
