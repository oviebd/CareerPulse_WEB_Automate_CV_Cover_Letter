'use client';

import { useState } from 'react';
import type { Job } from '@/types/database';

const SYMBOL: Record<string, string> = { GBP: '£', USD: '$', EUR: '€' };

function pay({ salary_min: min, salary_max: max, salary_currency: currency }: Job): string {
  const money = (n: number) => `${SYMBOL[currency] ?? `${currency || ''} `}${n.toLocaleString('en-GB')}`;
  if (min && max) return `${money(min)} to ${money(max)}`;
  if (min) return `From ${money(min)}`;
  return max ? `Up to ${money(max)}` : '';
}

/** Only web addresses become links. */
function webAddress(url: string | null): URL | null {
  try {
    const parsed = new URL(url?.trim() ?? '');
    return /^https?:$/.test(parsed.protocol) ? parsed : null;
  } catch {
    return null;
  }
}

export function JobDetails({ job, onEdit }: { job: Job; onEdit: (patch: Partial<Job>) => void }) {
  const [editing, setEditing] = useState(false);
  const advert = webAddress(job.job_url);

  const field = (
    label: string,
    key: 'company_name' | 'job_title' | 'location' | 'contact_name' | 'contact_email' | 'job_url',
    type = 'text'
  ) => (
    <label>
      <span className="cp-label">{label}</span>
      <input
        className="cp-field"
        type={type}
        value={job[key] ?? ''}
        onChange={(e) => {
          const value = e.target.value;
          onEdit({ [key]: value || (key === 'company_name' || key === 'job_title' ? '' : null) });
        }}
      />
    </label>
  );
  const amount = (label: string, key: 'salary_min' | 'salary_max') => (
    <label>
      <span className="cp-label">{label}</span>
      <input
        className="cp-field"
        type="number"
        min={0}
        inputMode="numeric"
        value={job[key] ?? ''}
        onChange={(e) => onEdit({ [key]: e.target.value ? Number(e.target.value) : null })}
      />
    </label>
  );

  return (
    <section className="cp-panel" aria-labelledby="job-details">
      <div className="app-head">
        <h2 id="job-details">Job details</h2>
        <button type="button" className="cp-btn" data-kind="card" data-size="small" onClick={() => setEditing(!editing)}>
          {editing ? 'Done' : 'Edit'}
        </button>
      </div>
      {editing ? (
        <div className="app-fields">
          {field('Company', 'company_name')}
          {field('Job title', 'job_title')}
          {field('Where', 'location')}
          {field('Link to the advert', 'job_url', 'url')}
          {amount('Salary from', 'salary_min')}
          {amount('Salary to', 'salary_max')}
          {field('Contact', 'contact_name')}
          {field('Contact’s email', 'contact_email', 'email')}
        </div>
      ) : (
        <dl className="app-facts">
          <dt>Where</dt>
          <dd>{job.location || 'Not added'}</dd>
          <dt>Salary</dt>
          <dd>{pay(job) || 'Not added'}</dd>
          <dt>Contact</dt>
          <dd>
            {[job.contact_name, job.contact_email].filter(Boolean).join(', ') || 'Not added'}
          </dd>
          <dt>Job advert</dt>
          <dd>
            {advert ? (
              <a className="cp-link" href={advert.href} target="_blank" rel="noopener noreferrer">
                {advert.hostname.replace(/^www\./, '')}
              </a>
            ) : (
              job.job_url || 'Not added'
            )}
          </dd>
        </dl>
      )}
    </section>
  );
}
