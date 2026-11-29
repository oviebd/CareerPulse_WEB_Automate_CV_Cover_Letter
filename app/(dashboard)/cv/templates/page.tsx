'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { VISIBLE_TEMPLATE_IDS, TEMPLATE_CONFIGS } from '@/src/config/templateConfig';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { apiFetch } from '@/lib/api-fetch';
import { useCvTemplates } from '@/hooks/useTemplates';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { useRequirePremium } from '@/hooks/useRequirePremium';
import { ExportMenu } from '@/components/shared/ExportMenu';
import { useCVProfile } from '@/hooks/useCV';
import { useJobSpecificCV } from '@/hooks/useJobSpecificCVs';
import { useSubscription } from '@/hooks/useSubscription';
import { useToast } from '@/components/ui/toast';
import type { CVTemplate, SubscriptionTier } from '@/types';
import { cvProfileToExportSnapshot } from '@/lib/cv-export-snapshot';
import { canUseTemplate, canAccessFeature } from '@/lib/subscription';
import { downloadCvExport, type ExportFormat } from '@/lib/export-client';
import { cn } from '@/lib/utils';
import {
  CV_DRAFT_UPDATED_EVENT,
  hasCvDraft,
} from '@/lib/cv-draft-storage';

const SWATCHES = ['#2563EB', '#0d9488', '#7c3aed', '#dc2626', '#0f172a'];

const CV_DOC_WIDTH = 794;
const CV_DOC_HEIGHT = 1123;

function TemplatePreviewThumb({
  templateId,
  accent,
  name,
}: {
  templateId: string;
  accent: string;
  name: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.3);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      if (w > 0) setScale(w / CV_DOC_WIDTH);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const src = `/api/cv/preview-html?template_id=${encodeURIComponent(templateId)}&sample=1&accent=${encodeURIComponent(accent)}`;
  return (
    <div ref={wrapRef} className="relative aspect-[210/297] w-full overflow-hidden bg-slate-100">
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{ width: CV_DOC_WIDTH, height: CV_DOC_HEIGHT, transform: `scale(${scale})` }}
      >
        <iframe
          src={src}
          className="pointer-events-none block max-w-none border-0"
          width={CV_DOC_WIDTH}
          height={CV_DOC_HEIGHT}
          title={`${name} sample preview`}
          loading="lazy"
        />
      </div>
    </div>
  );
}

function CVTemplatesPageContent() {
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const jobCvId = searchParams.get('job_cv_id');
  const { data: cv } = useCVProfile();
  const { data: jobCv, isLoading: jobCvLoading } = useJobSpecificCV(
    jobCvId ?? ''
  );
  const { tier } = useSubscription();
  const { requirePremium, openGoPremium } = useRequirePremium();
  const [color, setColor] = useState('#2563EB');
  const [exporting, setExporting] = useState<string | null>(null);
  const [draftActive, setDraftActive] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const compute = () => setDraftActive(hasCvDraft());
    compute();
    const onUpdate = () => compute();
    window.addEventListener(CV_DRAFT_UPDATED_EVENT, onUpdate);
    return () => window.removeEventListener(CV_DRAFT_UPDATED_EVENT, onUpdate);
  }, []);

  const { data: templates = [] } = useCvTemplates();

  async function runSetPreferredTemplate(id: string) {
    if (!cv) {
      toast('Create your CV profile first.', 'error');
      return;
    }
    if (draftActive) {
      toast('Press Save first to persist your core CV.', 'error');
      return;
    }
    await apiFetch(`/api/cvs/${cv.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ preferred_template_id: id }),
    });
    toast('Default template updated.', 'success');
  }

  function setPreferredTemplate(id: string) {
    const row = templates.find((t) => t.id === id);
    const availableTiers = (row?.available_tiers ?? ['free', 'pro']) as SubscriptionTier[];
    if (!canUseTemplate(availableTiers, tier)) {
      openGoPremium('template');
      return;
    }
    void runSetPreferredTemplate(id);
  }

  const canDocx = canAccessFeature(tier, 'docxExport');
  const canExport = canAccessFeature(tier, 'pdfExport');

  async function runExportCv(templateId: string, format: ExportFormat = 'pdf') {
    if (jobCvId) {
      if (!jobCv || jobCvLoading) return;
      setExporting(templateId);
      const result = await downloadCvExport(
        {
          job_cv_id: jobCvId,
          template_id: templateId,
          accent_color: color,
        },
        format
      );
      setExporting(null);
      if (result === 'upgrade_required') {
        openGoPremium(format === 'docx' ? 'docx' : 'export');
      } else if (result === 'error') {
        toast('Export failed.', 'error');
      }
      return;
    }

    if (!cv) return;
    setExporting(templateId);
    const result = await downloadCvExport(
      {
        id: cv.id,
        template_id: templateId,
        accent_color: color,
        cv_snapshot: cvProfileToExportSnapshot(cv),
      },
      format
    );
    setExporting(null);
    if (result === 'upgrade_required') {
      openGoPremium(format === 'docx' ? 'docx' : 'export');
    } else if (result === 'error') {
      toast('Export failed.', 'error');
    }
  }

  function exportCv(templateId: string, format: ExportFormat = 'pdf') {
    const row = templates.find((t) => t.id === templateId);
    const availableTiers = (row?.available_tiers ?? ['free', 'pro']) as SubscriptionTier[];
    const templateAllowed = canUseTemplate(availableTiers, tier);
    if (!templateAllowed) {
      openGoPremium('template');
      return;
    }
    const needsExportPremium =
      format === 'docx' ? !canDocx : !canExport;
    if (needsExportPremium) {
      requirePremium(format === 'docx' ? 'docx' : 'export', () => {
        void runExportCv(templateId, format);
      });
      return;
    }
    void runExportCv(templateId, format);
  }

  const hasEditableCv = jobCvId
    ? Boolean(jobCv && !jobCvLoading)
    : Boolean(cv);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <h1 className="font-display text-2xl font-bold">CV templates</h1>
      <p className="text-sm text-[var(--color-muted)]">
        Browse layouts with sample previews. Open a template to edit your CV with a live preview, then export PDF.
      </p>
      <div className="flex flex-wrap gap-2">
        <span className="text-sm text-[var(--color-muted)]">Gallery accent:</span>
        {SWATCHES.map((c) => (
          <button
            key={c}
            type="button"
            className="h-8 w-8 rounded-full border-2 border-white shadow ring-2 ring-transparent ring-offset-2"
            style={{ background: c }}
            onClick={() => setColor(c)}
          />
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {VISIBLE_TEMPLATE_IDS.map((tid) => {
          const cfg = TEMPLATE_CONFIGS[tid];
          const row = templates.find((t) => t.id === tid);
          const name = row?.name ?? cfg.label;
          const description = row?.description ?? cfg.description;
          const category = row?.category ?? cfg.layout;
          const isPremium = row ? row.is_premium : false;
          return (
            <Card key={tid} padding="none" className="flex flex-col overflow-hidden">
              <TemplatePreviewThumb templateId={tid} accent={cfg.templateAccent ?? color} name={name} />
              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-semibold">{name}</h2>
                    <div className="mt-1 flex flex-wrap gap-1">
                      <Badge variant="default" className="capitalize">
                        {category}
                      </Badge>
                      {cfg.atsRisk === 'low' ? (
                        <Badge variant="success">ATS-safe</Badge>
                      ) : (
                        <Badge variant="default">Design-first</Badge>
                      )}
                    </div>
                  </div>
                  {isPremium ? (
                    <Badge variant="warning">Premium</Badge>
                  ) : (
                    <Badge variant="success">Free</Badge>
                  )}
                </div>
                <p className="mt-2 flex-1 text-sm text-[var(--color-muted)]">{description}</p>
                <div className="mt-4 flex flex-col gap-2">
                  <Link
                    href={
                      hasEditableCv
                        ? `/cv/templates/${tid}/preview${
                            jobCvId
                              ? `?job_cv_id=${encodeURIComponent(jobCvId)}`
                              : ''
                          }`
                        : '#'
                    }
                    aria-disabled={!hasEditableCv}
                    className={cn(
                      'inline-flex items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition',
                      'bg-[var(--color-primary)] text-white shadow-sm hover:bg-[var(--color-primary-hover)]',
                      !hasEditableCv && 'pointer-events-none opacity-60'
                    )}
                    onClick={(e) => {
                      if (!hasEditableCv) e.preventDefault();
                    }}
                  >
                    Preview &amp; edit
                  </Link>
                  <div className="flex flex-wrap gap-2">
                    {!jobCvId ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={!cv || draftActive}
                        onClick={() => setPreferredTemplate(tid)}
                      >
                        Use as default
                      </Button>
                    ) : null}
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={exporting === tid}
                      disabled={!hasEditableCv || (!jobCvId && draftActive)}
                      onClick={() => exportCv(tid, 'pdf')}
                    >
                      Export PDF
                    </Button>
                    <ExportMenu
                      busyFormat={exporting === tid ? 'pdf' : null}
                      disabled={!hasEditableCv || (!jobCvId && draftActive)}
                      canExport={canExport}
                      canDocx={canDocx}
                      label="Export DOCX"
                      onExport={(format) => exportCv(tid, format)}
                    />
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export default function CVTemplatesPage() {
  return (
    <Suspense fallback={<p className="text-sm text-[var(--color-muted)]">Loading templates…</p>}>
      <CVTemplatesPageContent />
    </Suspense>
  );
}
