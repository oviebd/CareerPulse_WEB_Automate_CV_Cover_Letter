'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Chips } from '@/components/app/parts';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useUpsertJobApplication } from '@/hooks/useTracker';
import { STAGES, type StageId } from '@/lib/home';

const OPEN_STAGES = STAGES.filter((s) => s.id !== 'closed').map((s) => [s.id, s.label] as [StageId, string]);

/** Keeps track of a job applied to elsewhere. */
export function AddJobModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const router = useRouter();
  const { toast } = useToast();
  const create = useUpsertJobApplication();
  const [company, setCompany] = useState('');
  const [title, setTitle] = useState('');
  const [link, setLink] = useState('');
  const [stage, setStage] = useState<StageId>('applied');
  const [problem, setProblem] = useState('');

  function close() {
    setCompany('');
    setTitle('');
    setLink('');
    setStage('applied');
    setProblem('');
    onClose();
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!company.trim() || !title.trim()) {
      setProblem('Add the company and the job title.');
      return;
    }
    try {
      const job = await create.mutateAsync({
        company_name: company.trim(),
        job_title: title.trim(),
        job_url: link.trim() || undefined,
        status: STAGES.find((s) => s.id === stage)!.status,
      });
      toast(`${company.trim()} is added.`, 'success', {
        label: 'Open it',
        onClick: () => router.push(`/applications/${job.id}`),
      });
      close();
    } catch {
      setProblem('We couldn’t add the job. Please try again.');
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={close} title="Add a job">
      <form onSubmit={(e) => void add(e)} className="flex flex-col gap-[18px]" noValidate>
        <p className="cp-soft -mt-3">We’ll keep track of it.</p>
        <label>
          <span className="cp-label">Company</span>
          <input
            className="cp-field"
            value={company}
            autoFocus
            onChange={(e) => {
              setCompany(e.target.value);
              setProblem('');
            }}
          />
        </label>
        <label>
          <span className="cp-label">Job title</span>
          <input
            className="cp-field"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setProblem('');
            }}
          />
        </label>
        <div>
          <span className="cp-label">Where are you with it?</span>
          <Chips label="Stage" options={OPEN_STAGES} value={stage} onChange={setStage} />
        </div>
        <label>
          <span className="cp-label">
            Link to the advert <span className="cp-small font-normal">Optional</span>
          </span>
          <input className="cp-field" inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} />
        </label>
        {problem ? (
          <p role="alert" className="cp-bad">
            {problem}
          </p>
        ) : null}
        <div className="mt-1 flex flex-wrap gap-2">
          <button type="submit" className="cp-btn" data-kind="blue" disabled={create.isPending}>
            {create.isPending ? 'Adding…' : 'Add job'}
          </button>
          <button type="button" className="cp-btn" data-kind="plain" onClick={close}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
