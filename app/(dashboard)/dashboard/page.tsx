'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Applications } from '@/components/home/Applications';
import { JobComposer } from '@/components/home/JobComposer';
import { UpNext } from '@/components/home/UpNext';
import { AddJobModal } from '@/components/jobs/AddJobModal';
import { useCreateBlankCv } from '@/hooks/useCreateBlankCv';
import { useJobApplications } from '@/hooks/useTracker';
import { useAuthStore } from '@/stores/useAuthStore';
import '@/components/home/home.css';

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function HomePage() {
  const firstName = useAuthStore((s) => s.profile?.full_name?.trim().split(/\s+/)[0]);
  const { data: jobs = [], isPending, isError, refetch } = useJobApplications();
  const { createCv, creating } = useCreateBlankCv();
  const [adding, setAdding] = useState(false);

  return (
    <div className="home cp-text">
      <section className="home-hero">
        <h1 className="cp-rise">
          {greeting()}
          {firstName ? `, ${firstName}` : ''}.
          <br />
          <span>What are we applying for?</span>
        </h1>
        <JobComposer />
        <div className="home-links cp-rise">
          <button type="button" className="cp-quiet" disabled={creating} onClick={() => void createCv()}>
            {creating ? 'Opening a blank CV…' : 'Start a blank CV'}
          </button>
          <Link href="/cv/upload" className="cp-quiet">
            Upload a CV
          </Link>
          <button type="button" className="cp-quiet" onClick={() => setAdding(true)}>
            Add a job I already applied to
          </button>
        </div>
      </section>

      <UpNext jobs={jobs} />

      <Applications
        jobs={jobs}
        loading={isPending}
        failed={isError}
        onRetry={() => void refetch()}
        onAdd={() => setAdding(true)}
      />

      <AddJobModal isOpen={adding} onClose={() => setAdding(false)} />
    </div>
  );
}
