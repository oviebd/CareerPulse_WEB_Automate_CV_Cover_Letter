'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DocumentThumb } from '@/components/app/DocumentThumb';
import { Chevron, Menu, PageTitle, Seg } from '@/components/app/parts';
import { CvTitleModal } from '@/components/cv/CvTitleModal';
import { useToast } from '@/components/ui/toast';
import { useCoverLettersList, useToggleCoverLetterFavourite } from '@/hooks/useCoverLetters';
import { useCreateBlankCv } from '@/hooks/useCreateBlankCv';
import { useDeleteWithUndo } from '@/hooks/useDeleteWithUndo';
import { useRequirePremium } from '@/hooks/useRequirePremium';
import { apiFetch } from '@/lib/api-fetch';
import { downloadCvExport, exportCoverLetter, type ExportFormat } from '@/lib/export-client';
import { dayName } from '@/lib/home';
import { VISIBLE_TEMPLATE_IDS } from '@/src/config/templateConfig';
import { normalizeTemplateId } from '@/src/utils/cvDefaults';
import { useAuthStore } from '@/stores/useAuthStore';
import type { CoverLetter, CVProfile } from '@/types';

type Tab = 'cvs' | 'cover-letters';

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

function edited(iso: string): string {
  const day = dayName(new Date(iso), new Date());
  return `Edited ${day}`;
}

function useAllCVs() {
  const userId = useAuthStore((s) => s.user?.id);
  return useQuery({
    queryKey: ['all-cvs', userId],
    enabled: !!userId,
    queryFn: () => apiFetch<CVProfile[]>('/api/cvs'),
    staleTime: 30_000,
  });
}

function useDownload() {
  const { toast } = useToast();
  const { requirePremium, openGoPremium } = useRequirePremium();

  return (doc: { cv: CVProfile } | { letter: CoverLetter }, format: ExportFormat) =>
    requirePremium(format === 'docx' ? 'docx' : 'export', () => {
      toast('Getting your file ready…');
      const file =
        'cv' in doc
          ? downloadCvExport(
              {
                id: doc.cv.id,
                template_id: normalizeTemplateId(doc.cv.preferred_template_id ?? 'classic'),
                accent_color: doc.cv.accent_color ?? undefined,
              },
              format
            )
          : exportCoverLetter({ id: doc.letter.id, template_id: doc.letter.template_id }, format);
      void file.then((result) => {
        if (result === 'upgrade_required') openGoPremium('export');
        if (result === 'error') toast('We couldn’t make the file. Please try again.', 'error');
      });
    });
}

function NewTile({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Menu
      className="doc-new"
      align="fill"
      triggerClass="doc-new-tile"
      trigger={
        <>
          <svg width="34" height="34" viewBox="0 0 34 34" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
            <path d="M17 6v22M6 17h22" />
          </svg>
          {label}
        </>
      }
    >
      {children}
    </Menu>
  );
}

function CVTile({ cv }: { cv: CVProfile }) {
  const [renaming, setRenaming] = useState(false);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { remove } = useDeleteWithUndo(['all-cvs', 'cv-versions']);
  const download = useDownload();
  const name = cv.name?.trim() || 'Untitled CV';
  const tailored = (cv.job_ids?.length ?? 0) > 0;

  async function rename(title: string) {
    setSaving(true);
    try {
      await apiFetch(`/api/cvs/${cv.id}`, { method: 'PATCH', body: JSON.stringify({ name: title.trim() }) });
      await queryClient.invalidateQueries({ queryKey: ['all-cvs'] });
      void queryClient.invalidateQueries({ queryKey: ['cv-versions'] });
      setRenaming(false);
    } catch {
      toast('We couldn’t change the name. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="relative min-w-0">
      <Link
        href={`/cv/edit/${cv.id}${tailored ? '?tailored=true' : ''}`}
        className="cp-tile"
        aria-label={`Open ${name}`}
      >
        <DocumentThumb doc={{ cv }} />
      </Link>
      <div className="doc-line">
        <div className="cp-grow">
          <h3>{name}</h3>
          <p>{edited(cv.updated_at)}</p>
        </div>
        <Menu label={`More for ${name}`} up>
          <button type="button" onClick={() => setRenaming(true)}>
            Rename
          </button>
          <button type="button" onClick={() => download({ cv }, 'pdf')}>
            Download PDF
          </button>
          <button type="button" onClick={() => download({ cv }, 'docx')}>
            Download Word
          </button>
          <button type="button" data-danger onClick={() => remove(`/api/cvs/${cv.id}`, 'CV deleted')}>
            Delete
          </button>
        </Menu>
      </div>
      <CvTitleModal
        isOpen={renaming}
        defaultTitle={name}
        onClose={() => setRenaming(false)}
        onConfirm={rename}
        isSubmitting={saving}
        submitLabel="Save name"
      />
    </article>
  );
}

function LetterTile({ letter }: { letter: CoverLetter }) {
  const star = useToggleCoverLetterFavourite();
  const { remove } = useDeleteWithUndo(['cover-letters']);
  const download = useDownload();
  const name = letter.name?.trim() || letter.company_name?.trim() || 'Cover letter';
  const starred = Boolean(letter.is_favourited);

  return (
    <article className="relative min-w-0">
      <Link href={`/cover-letters/${letter.id}`} className="cp-tile" aria-label={`Open ${name}`}>
        <DocumentThumb doc={{ letter }} />
      </Link>
      <div className="doc-line">
        <div className="cp-grow">
          <h3>{name}</h3>
          <p>{edited(letter.updated_at ?? letter.created_at)}</p>
        </div>
        <button
          type="button"
          className="cp-round"
          aria-label={`Star ${name}`}
          aria-pressed={starred}
          disabled={star.isPending}
          onClick={() => star.mutate({ id: letter.id, is_favourited: !starred })}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 20 20"
            fill={starred ? '#d98a00' : 'none'}
            stroke={starred ? '#d98a00' : 'currentColor'}
            strokeWidth="1.7"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="m10 2.6 2.3 4.7 5.1.7-3.7 3.6.9 5.1L10 14.3l-4.6 2.4.9-5.1L2.6 8l5.1-.7Z" />
          </svg>
        </button>
        <Menu label={`More for ${name}`} up>
          <button type="button" onClick={() => download({ letter }, 'pdf')}>
            Download PDF
          </button>
          <button type="button" onClick={() => download({ letter }, 'docx')}>
            Download Word
          </button>
          <button
            type="button"
            data-danger
            onClick={() => remove(`/api/cover-letters/${letter.id}`, 'Letter deleted')}
          >
            Delete
          </button>
        </Menu>
      </div>
    </article>
  );
}

function Waits() {
  return (
    <>
      {[1, 2].map((i) => (
        <div key={i} className="cp-wait aspect-[1/1.08]" />
      ))}
    </>
  );
}

export default function DocumentsPage() {
  const params = useSearchParams();
  const [tab, setTab] = useState<Tab>(params.get('tab') === 'cover-letters' ? 'cover-letters' : 'cvs');
  const { createCv, creating } = useCreateBlankCv();
  const { isLeaving } = useDeleteWithUndo([]);
  const cvList = useAllCVs();
  const letterList = useCoverLettersList();

  const cvs = (cvList.data ?? []).filter((cv) => !isLeaving(`/api/cvs/${cv.id}`));
  const letters = (letterList.data ?? [])
    .filter((l) => !isLeaving(`/api/cover-letters/${l.id}`))
    .sort((a, b) => Number(Boolean(b.is_favourited)) - Number(Boolean(a.is_favourited)));
  const main = cvs.filter((cv) => !cv.job_ids?.length);
  const tailored = cvs.filter((cv) => cv.job_ids?.length);
  const ready = cvList.data && letterList.data;
  const failed = tab === 'cvs' ? cvList.isError : letterList.isError;

  return (
    <>
      <PageTitle
        soft={ready ? `${count(cvs.length, 'CV')}, ${count(letters.length, 'letter')}.` : 'All in one place.'}
        actions={
          <Seg
            label="Type of document"
            options={[
              ['cvs', 'CVs'],
              ['cover-letters', 'Cover letters'],
            ]}
            value={tab}
            onChange={(next) => {
              setTab(next);
              window.history.replaceState(null, '', next === 'cvs' ? '/documents' : `/documents?tab=${next}`);
            }}
          />
        }
      >
        Your documents.
      </PageTitle>

      {failed ? (
        <p role="alert" className="cp-problem mt-10">
          We couldn’t load your documents.{' '}
          <button type="button" className="font-semibold underline" onClick={() => void (tab === 'cvs' ? cvList : letterList).refetch()}>
            Try again
          </button>
        </p>
      ) : null}

      {tab === 'cvs' ? (
        <>
          <section className="cp-rise mt-[52px]" style={{ animationDelay: '.1s' }}>
            <h2 className="cp-h2 mb-5">Main CVs</h2>
            <div className="cp-tiles" data-pairs>
              <NewTile label={creating ? 'Opening…' : 'New CV'}>
                <Link href="/applications/new">
                  <b>For a job</b>
                  <small>Paste the job description</small>
                </Link>
                <button type="button" disabled={creating} onClick={() => void createCv()}>
                  <b>Blank CV</b>
                  <small>Start from nothing</small>
                </button>
                <Link href="/cv/upload">
                  <b>Upload a CV</b>
                  <small>PDF or Word</small>
                </Link>
              </NewTile>
              {cvList.isLoading ? <Waits /> : main.map((cv) => <CVTile key={cv.id} cv={cv} />)}
            </div>
          </section>
          {tailored.length ? (
            <section className="mt-[52px]">
              <h2 className="cp-h2 mb-5">Made for a job</h2>
              <div className="cp-tiles" data-pairs>
                {tailored.map((cv) => (
                  <CVTile key={cv.id} cv={cv} />
                ))}
              </div>
            </section>
          ) : null}
        </>
      ) : (
        <section className="cp-rise mt-[52px]">
          <h2 className="cp-h2 mb-5">Cover letters</h2>
          <div className="cp-tiles" data-pairs>
            <NewTile label="New letter">
              <Link href="/cover-letters/new/jd">
                <b>For a job</b>
                <small>Paste the job description</small>
              </Link>
              <Link href="/cover-letters/new?source=scratch">
                <b>Blank page</b>
                <small>Write it yourself</small>
              </Link>
              <Link href="/cover-letters/new/existing">
                <b>Improve one I have</b>
                <small>Paste it and we’ll rewrite it</small>
              </Link>
              <Link href="/cover-letters/new/upload">
                <b>Upload a letter</b>
                <small>PDF or Word</small>
              </Link>
            </NewTile>
            {letterList.isLoading ? <Waits /> : letters.map((l) => <LetterTile key={l.id} letter={l} />)}
          </div>
        </section>
      )}

      <Link href={tab === 'cvs' ? '/cv/templates' : '/cover-letters/templates'} className="doc-looks">
        {tab === 'cvs'
          ? `Want a different look? Browse ${VISIBLE_TEMPLATE_IDS.length} templates.`
          : 'Want a different look? Browse letter templates.'}
        <Chevron />
      </Link>
    </>
  );
}
