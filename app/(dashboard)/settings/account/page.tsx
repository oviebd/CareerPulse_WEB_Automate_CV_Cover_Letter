'use client';

import { useEffect, useRef, useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { apiFetch } from '@/lib/api-fetch';
import { useAuthStore } from '@/stores/useAuthStore';

const SAVE_AFTER = 800;

export default function AccountSettingsPage() {
  const { toast } = useToast();
  const profile = useAuthStore((s) => s.profile);
  const user = useAuthStore((s) => s.user);
  const setProfile = useAuthStore((s) => s.setProfile);
  const [name, setName] = useState(profile?.full_name ?? '');
  const [state, setState] = useState<'' | 'saving' | 'saved' | 'failed'>('');
  const [downloading, setDownloading] = useState(false);
  const [asking, setAsking] = useState(false);
  const [phrase, setPhrase] = useState('');
  const [deleting, setDeleting] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const waiting = useRef<string | null>(null);

  async function save(next: string) {
    waiting.current = null;
    try {
      const updated = await apiFetch<{ full_name?: string | null }>('/api/account', {
        method: 'PATCH',
        body: JSON.stringify({ full_name: next }),
      });
      const now = useAuthStore.getState().profile;
      if (now) setProfile({ ...now, full_name: updated.full_name ?? next });
      if (waiting.current === null) setState('saved');
    } catch {
      setState('failed');
    }
  }

  const saveRef = useRef(save);
  saveRef.current = save;
  // Leaving the page saves what was typed last.
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      if (waiting.current !== null) void saveRef.current(waiting.current);
    },
    []
  );

  function change(next: string) {
    setName(next);
    if (timer.current) clearTimeout(timer.current);
    waiting.current = next.trim() || null;
    setState(next.trim() ? 'saving' : '');
    if (next.trim()) timer.current = setTimeout(() => void save(next.trim()), SAVE_AFTER);
  }

  async function download() {
    setDownloading(true);
    try {
      const data = await apiFetch<unknown>('/api/account/export');
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'careerpulse-data.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast('We couldn’t get your data. Please try again.', 'error');
    } finally {
      setDownloading(false);
    }
  }

  async function deleteAccount() {
    setDeleting(true);
    try {
      await apiFetch('/api/account', { method: 'DELETE' });
      window.location.href = '/';
    } catch {
      toast('We couldn’t delete your account. Please try again.', 'error');
      setDeleting(false);
    }
  }

  const email = user?.email ?? profile?.email;

  return (
    <>
      <section className="cp-panel">
        <label className="block max-w-[440px]">
          <span className="cp-label">Your name</span>
          <input className="cp-field" autoComplete="name" value={name} onChange={(e) => change(e.target.value)} />
        </label>
        <p className="cp-small ml-1 mt-2 min-h-[22px]" role="status">
          {state === 'saving'
            ? 'Saving…'
            : state === 'saved'
              ? 'Saved'
              : state === 'failed'
                ? 'We couldn’t save that. Please try again.'
                : name.trim()
                  ? ''
                  : 'Your name goes on new CVs and letters.'}
        </p>
        {email ? (
          <div className="ml-1 mt-4">
            <h2 className="cp-label !m-0">Email</h2>
            <p className="cp-soft">{email}</p>
          </div>
        ) : null}
      </section>

      <section className="cp-panel cp-split">
        <div>
          <h2 className="cp-h2">Your data</h2>
          <p className="cp-soft mt-1">Download your CVs, letters and applications as one file.</p>
        </div>
        <button type="button" className="cp-btn" data-kind="card" disabled={downloading} onClick={() => void download()}>
          {downloading ? 'Getting your data…' : 'Download'}
        </button>
      </section>

      <section className="cp-panel cp-split">
        <div>
          <h2 className="cp-h2">Delete account</h2>
          <p className="cp-soft mt-1">Removes your CVs, letters and applications for good.</p>
        </div>
        <button
          type="button"
          className="cp-btn !text-[var(--cp-error)]"
          data-kind="card"
          onClick={() => {
            setPhrase('');
            setAsking(true);
          }}
        >
          Delete…
        </button>
      </section>

      <Modal isOpen={asking} onClose={() => (deleting ? undefined : setAsking(false))} title="Delete your account?">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (phrase === 'DELETE') void deleteAccount();
          }}
        >
          <label>
            <span className="cp-soft mb-4 block">This can’t be undone. Type DELETE to confirm.</span>
            <input
              className="cp-field"
              autoFocus
              autoComplete="off"
              autoCapitalize="characters"
              value={phrase}
              onChange={(e) => setPhrase(e.target.value)}
            />
          </label>
          <div className="mt-6 flex flex-wrap gap-2">
            <button type="submit" className="cp-btn" data-kind="danger" disabled={phrase !== 'DELETE' || deleting}>
              {deleting ? 'Deleting…' : 'Delete for good'}
            </button>
            <button type="button" className="cp-btn" disabled={deleting} onClick={() => setAsking(false)}>
              Keep my account
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
