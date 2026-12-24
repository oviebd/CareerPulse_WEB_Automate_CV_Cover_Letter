'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { apiFetch } from '@/lib/api-fetch';
import { useAuthStore } from '@/stores/useAuthStore';

interface Doc {
  id: string;
  name: string | null;
  job_ids: string[] | null;
  updated_at: string;
}

/** Picks a CV or letter that already exists, for a job. */
export function LinkAssetModal({
  jobId,
  type,
  isOpen,
  onClose,
}: {
  jobId: string;
  type: 'cv' | 'cover_letter';
  isOpen: boolean;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const isCv = type === 'cv';

  const { data: docs = [], isPending } = useQuery({
    queryKey: ['linkable-documents', type, userId, jobId],
    enabled: isOpen && !!userId,
    queryFn: async () => {
      const all = await apiFetch<Doc[]>(isCv ? '/api/cvs' : '/api/cover-letters');
      return all.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    },
  });
  const free = docs.filter((d) => !(d.job_ids ?? []).includes(jobId));
  const shown = free.filter((d) => (d.name ?? '').toLowerCase().includes(search.trim().toLowerCase()));

  async function pick(doc: Doc) {
    setBusy(doc.id);
    try {
      await apiFetch(`/api/jobs/${jobId}/link`, {
        method: 'POST',
        body: JSON.stringify({ type, assetId: doc.id, action: 'link' }),
      });
      toast(isCv ? 'CV added.' : 'Letter added.', 'success');
      for (const key of ['job-detail', 'job-applications', 'linkable-documents']) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
      onClose();
    } catch {
      toast('We couldn’t add it. Please try again.', 'error');
    } finally {
      setBusy(null);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={isCv ? 'Pick a CV' : 'Pick a letter'}>
      {free.length > 6 ? (
        <input
          type="search"
          className="cp-field mb-4"
          placeholder="Search by name"
          aria-label="Search by name"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      ) : null}
      {isPending || shown.length === 0 ? (
        <p className="cp-soft py-8 text-center" role="status">
          {isPending
            ? 'One moment…'
            : search
              ? 'Nothing with that name.'
              : `You have no other ${isCv ? 'CVs' : 'letters'} yet.`}
        </p>
      ) : (
        <ul className="cp-list max-h-[340px] overflow-y-auto">
          {shown.map((doc) => (
            <li key={doc.id}>
              <button type="button" className="cp-row" disabled={busy !== null} onClick={() => void pick(doc)}>
                <span className="cp-grow">
                  <b className="block truncate">{doc.name || 'Untitled'}</b>
                  <span className="cp-small">
                    Edited {new Date(doc.updated_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}
                  </span>
                </span>
                <span className="cp-link">{busy === doc.id ? 'Adding…' : 'Add'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
