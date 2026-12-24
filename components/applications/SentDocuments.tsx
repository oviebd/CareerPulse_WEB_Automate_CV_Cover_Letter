'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Menu } from '@/components/app/parts';
import { DocumentThumb } from '@/components/app/DocumentThumb';
import { LinkAssetModal } from '@/components/jobs/LinkAssetModal';
import { useToast } from '@/components/ui/toast';
import { apiFetch } from '@/lib/api-fetch';
import type { CoverLetter, CVProfile } from '@/types';
import type { Job } from '@/types/database';

type Kind = 'cv' | 'cover_letter';

function Page({ kind, id }: { kind: Kind; id: string }) {
  const { data } = useQuery({
    queryKey: ['sent-document', kind, id],
    queryFn: async () =>
      kind === 'cv'
        ? { cv: await apiFetch<CVProfile>(`/api/cvs/${id}`) }
        : { letter: await apiFetch<CoverLetter>(`/api/cover-letters/${id}`) },
  });
  return data ? <DocumentThumb doc={data} /> : <span className="cp-sheet" style={{ aspectRatio: '794 / 1123' }} />;
}

function Sent({ job, kind, docs, onPick }: { job: Job; kind: Kind; docs: { id: string }[]; onPick: () => void }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const label = kind === 'cv' ? 'CV' : 'Cover letter';
  const [doc, ...rest] = docs;

  async function takeOff() {
    try {
      const res = await fetch(`/api/jobs/${job.id}/link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: kind, assetId: doc.id, action: 'unlink' }),
      });
      if (!res.ok) throw new Error();
      toast(`${label} removed from this application. It’s still in Documents.`, 'success');
      void queryClient.invalidateQueries({ queryKey: ['job-detail', job.id] });
      void queryClient.invalidateQueries({ queryKey: ['job-applications'] });
    } catch {
      toast('We couldn’t change that. Please try again.', 'error');
    }
  }

  if (!doc) {
    return (
      <div>
        <b className="mb-3.5 block font-semibold">{label}</b>
        <button type="button" className="app-doc-add" onClick={onPick}>
          Add a {kind === 'cv' ? 'CV' : 'letter'}
        </button>
      </div>
    );
  }
  const href = kind === 'cv' ? `/cv/edit/${doc.id}?tailored=true` : `/cover-letters/${doc.id}`;
  return (
    <div>
      <Link href={href} className="app-doc" aria-label={`Open the ${label}`}>
        <b>{label}</b>
        <Page kind={kind} id={doc.id} />
      </Link>
      <Menu label={`${label} options`}>
        <Link href={href}>Open</Link>
        {rest.map((other, i) => (
          <Link key={other.id} href={kind === 'cv' ? `/cv/edit/${other.id}?tailored=true` : `/cover-letters/${other.id}`}>
            Open version {i + 2}
          </Link>
        ))}
        <button type="button" onClick={onPick}>
          Add another
        </button>
        <button type="button" onClick={() => void takeOff()}>
          Remove from this application
        </button>
      </Menu>
    </div>
  );
}

/** The CV and letter that went with an application, as they look. */
export function SentDocuments({ job, sent }: { job: Job; sent: boolean }) {
  const [picking, setPicking] = useState<Kind | null>(null);
  const cvs = job.cvs ?? [];
  const letters = job.cover_letters ?? [];
  const none = cvs.length + letters.length === 0;

  return (
    <section className="cp-panel app-docs" aria-labelledby="sent-documents">
      <div className="app-head">
        <h2 id="sent-documents">{sent ? 'What you sent' : 'Your documents'}</h2>
      </div>
      {none ? (
        <div className="flex flex-1 flex-col items-start gap-3.5 pb-9 pt-1">
          <p className="cp-soft max-w-[38ch]">
            Nothing here yet. We can write a CV and letter for this job, or you can pick ones you have.
          </p>
          <div className="app-actions mt-1.5">
            <Link href="/applications/new" className="cp-btn" data-kind="blue">
              Write them
            </Link>
            <button type="button" className="cp-btn" data-kind="card" onClick={() => setPicking('cv')}>
              Pick a CV
            </button>
            <button type="button" className="cp-btn" data-kind="card" onClick={() => setPicking('cover_letter')}>
              Pick a letter
            </button>
          </div>
        </div>
      ) : (
        <div className="app-docs-pages">
          <Sent job={job} kind="cv" docs={cvs} onPick={() => setPicking('cv')} />
          <Sent job={job} kind="cover_letter" docs={letters} onPick={() => setPicking('cover_letter')} />
        </div>
      )}
      {picking ? <LinkAssetModal jobId={job.id} type={picking} isOpen onClose={() => setPicking(null)} /> : null}
    </section>
  );
}
