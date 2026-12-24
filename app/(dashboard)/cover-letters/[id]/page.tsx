'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { LetterEditor } from '@/components/cover-letter/editor/LetterEditor';
import { useCoverLetter } from '@/hooks/useCoverLetters';
import { ApiError, apiFetch } from '@/lib/api-fetch';
import type { Job } from '@/types/database';

export default function CoverLetterPage() {
  const { id } = useParams<{ id: string }>();
  const { data: letter, isError, error, refetch } = useCoverLetter(id);
  const jobId = letter?.job_ids?.[0];
  // The job knows the company and title best. Without it, the letter's own will do.
  const job = useQuery({
    queryKey: ['job', jobId],
    queryFn: () => apiFetch<Job>(`/api/jobs/${jobId}`),
    enabled: Boolean(jobId),
    retry: false,
  });

  if (letter && (!jobId || !job.isPending)) {
    return <LetterEditor key={letter.id} letter={letter} job={job.data ?? null} />;
  }
  if (!isError) {
    return (
      <div role="status" aria-label="Loading">
        <div className="cp-wait mx-auto h-[70vh] max-w-[740px]" />
      </div>
    );
  }
  const gone = error instanceof ApiError && error.status === 404;
  return (
    <div className="cp-empty">
      <p className="cp-h2">{gone ? 'This letter isn’t here any more.' : 'We couldn’t load this letter.'}</p>
      <p className="cp-soft">{gone ? 'It may have been deleted.' : 'Check your connection, then try again.'}</p>
      {gone ? (
        <Link href="/documents?tab=cover-letters" className="cp-btn" data-kind="blue">
          All letters
        </Link>
      ) : (
        <button type="button" className="cp-btn" data-kind="blue" onClick={() => void refetch()}>
          Try again
        </button>
      )}
    </div>
  );
}
