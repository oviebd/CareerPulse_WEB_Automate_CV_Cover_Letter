'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { BackLink, PageTitle } from '@/components/app/parts';
import { FollowUpEmail } from '@/components/applications/FollowUpEmail';
import { JobDetails } from '@/components/applications/JobDetails';
import { NextStep } from '@/components/applications/NextStep';
import { SentDocuments } from '@/components/applications/SentDocuments';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useJobEditing } from '@/hooks/useJobEditing';
import { useUpdateApplicationStatus } from '@/hooks/useTracker';
import { STAGES, stageOf, type StageId } from '@/lib/home';
import type { Job, JobStatus } from '@/types/database';
import '@/components/applications/applications.css';

const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) : '';

/** When a stage was reached, where we know it. */
function reached(job: Job, stage: StageId): string {
  if (stage === 'saved') return day(job.saved_at ?? job.created_at);
  if (stage === 'applied') return day(job.applied_at);
  if (stage === 'interview') return day(job.interview_at);
  return stage === 'offer' ? day(job.offer_at) : '';
}

function Application({ job }: { job: Job }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { mutate } = useUpdateApplicationStatus();
  const { edit, retry, state } = useJobEditing(job.id);
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const stage = stageOf(job.status);
  const at = STAGES.findIndex((s) => s.id === stage);

  function setStatus(status: JobStatus, undoTo?: JobStatus) {
    const before = job.status;
    const show = (s: JobStatus) =>
      queryClient.setQueryData<Job | null>(['job-detail', job.id], (j) => (j ? { ...j, status: s } : j));
    show(status);
    mutate(
      { id: job.id, status },
      {
        onError: () => {
          show(before);
          toast('That move wasn’t saved. Please try again.', 'error');
        },
        onSuccess: () => {
          if (!undoTo) return;
          toast(`Moved to ${STAGES.find((s) => s.id === stageOf(status))!.label}`, 'success', {
            label: 'Undo',
            onClick: () => setStatus(undoTo),
          });
        },
      }
    );
  }

  async function remove() {
    setDeleting(true);
    try {
      const res = await fetch(`/api/jobs/${job.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error();
      void queryClient.invalidateQueries({ queryKey: ['job-applications'] });
      void queryClient.invalidateQueries({ queryKey: ['tracked-jobs-count'] });
      toast('Application deleted.', 'success');
      router.push('/dashboard');
    } catch {
      setDeleting(false);
      toast('We couldn’t delete it. Please try again.', 'error');
    }
  }

  return (
    <>
      <BackLink href="/dashboard">All applications</BackLink>
      <PageTitle soft={`${job.job_title || 'Untitled job'}.`}>{job.company_name || 'No company yet'}.</PageTitle>

      <div className="app-stages cp-rise" role="group" aria-label="Stage" style={{ animationDelay: '.08s' }}>
        {STAGES.map((s, i) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={s.id === stage}
            data-past={i <= at || undefined}
            onClick={() => s.id !== stage && setStatus(s.status, job.status)}
          >
            <i aria-hidden />
            <b>{s.label}</b>
            <small>{i <= at ? reached(job, s.id) : ''}</small>
          </button>
        ))}
      </div>

      <div className="app-grid cp-rise" style={{ animationDelay: '.14s' }}>
        <NextStep job={job} onStatus={(status) => setStatus(status, job.status)} />
        <SentDocuments job={job} sent={stage !== 'saved'} />
        <section className="cp-panel app-notes" data-tone="azure" aria-labelledby="notes">
          <div className="app-head">
            <h2 id="notes">Notes</h2>
            <span role="status" className="cp-small">
              {state === 'saving' ? (
                'Saving…'
              ) : state === 'saved' ? (
                'Saved'
              ) : (
                <button type="button" className="cp-link min-h-[44px]" onClick={() => void retry()}>
                  Not saved. Try again
                </button>
              )}
            </span>
          </div>
          <textarea
            aria-label="Notes"
            value={job.notes ?? ''}
            placeholder="Interview notes, contacts, next steps…"
            onChange={(e) => edit({ notes: e.target.value || null })}
          />
        </section>
        <FollowUpEmail job={job} />
        <JobDetails job={job} onEdit={edit} />
      </div>

      <div className="mt-9 flex justify-center">
        <button type="button" className="cp-btn text-[var(--color-danger)]" data-kind="plain" onClick={() => setAsking(true)}>
          Delete this application
        </button>
      </div>

      <Modal isOpen={asking} onClose={() => setAsking(false)} title="Delete this application?">
        <p className="cp-soft">Your notes go with it. Your CV and letter stay in Documents.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <button type="button" className="cp-btn" data-kind="danger" disabled={deleting} onClick={() => void remove()}>
            {deleting ? 'Deleting…' : 'Delete'}
          </button>
          <button type="button" className="cp-btn" onClick={() => setAsking(false)}>
            Keep it
          </button>
        </div>
      </Modal>
    </>
  );
}

export default function ApplicationPage() {
  const { id } = useParams<{ id: string }>();
  const { data: job, isPending, isError, refetch } = useQuery({
    queryKey: ['job-detail', id],
    queryFn: async (): Promise<Job | null> => {
      const res = await fetch(`/api/jobs/${id}`);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error('job_fetch_failed');
      return res.json() as Promise<Job>;
    },
  });

  if (job) return <Application key={job.id} job={job} />;
  if (isPending) {
    return (
      <div aria-label="Loading" role="status">
        <div className="cp-wait mb-9 h-32 max-w-xl" />
        <div className="cp-wait h-96" />
      </div>
    );
  }
  return (
    <div className="cp-empty">
      <p className="cp-h2">{isError ? 'We couldn’t load this application.' : 'This application isn’t here any more.'}</p>
      <p className="cp-soft">
        {isError ? 'Check your connection, then try again.' : 'It may have been deleted.'}
      </p>
      {isError ? (
        <button type="button" className="cp-btn" data-kind="blue" onClick={() => void refetch()}>
          Try again
        </button>
      ) : (
        <Link href="/dashboard" className="cp-btn" data-kind="blue">
          All applications
        </Link>
      )}
    </div>
  );
}
