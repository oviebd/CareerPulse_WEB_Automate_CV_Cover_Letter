'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, notFound, useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCvTemplates } from '@/hooks/useTemplates';
import { usePreviewBlobUrl } from '@/hooks/usePreviewBlobUrl';
import { DocumentPrintPreviewFrame } from '@/components/shared/DocumentPrintPreviewFrame';
import { PageLoading } from '@/components/app/PageLoading';
import { BackLink, PageTitle } from '@/components/app/parts';
import { ColourDots } from '@/components/shared/TemplateGallery';
import { Card } from '@/components/ui/card';
import { useRequirePremium } from '@/hooks/useRequirePremium';
import { Modal } from '@/components/ui/modal';
import { CVFormFields, type CVFormTab } from '@/components/cv/CVFormFields';
import { Sidebar } from '@/components/cv/premium/Sidebar';
import type { CVSectionVisibility } from '@/types';
import { profileToUniversalCV } from '@/lib/cv-universal-bridge';
import { useCVProfile, useCoreCVVersions } from '@/hooks/useCV';
import { useJobSpecificCV } from '@/hooks/useJobSpecificCVs';
import { useSubscription } from '@/hooks/useSubscription';
import { useToast } from '@/components/ui/toast';
import type {
  AwardEntry,
  CertificationEntry,
  CustomSection,
  CVProfile,
  CVTemplate,
  EducationEntry,
  ExperienceEntry,
  LanguageEntry,
  JobSpecificCV,
  ProjectEntry,
  Publication,
  ReferralEntry,
  Research,
  SkillCategory,
  SubscriptionTier,
  Volunteer,
} from '@/types';
import { canUseTemplate, canAccessFeature } from '@/lib/subscription';
import { ExportMenu } from '@/components/shared/ExportMenu';
import { downloadCvExport, type ExportFormat } from '@/lib/export-client';
import type { CVExtraPayload } from '@/lib/cv-universal-bridge';

function readCvExtra(d: CVProfile) {
  const x = (d.cv_extra ?? {}) as Partial<CVExtraPayload>;
  return {
    publications: (x.publications ?? []) as Publication[],
    research: (x.research ?? []) as Research[],
    volunteer: (x.volunteer ?? []) as Volunteer[],
    interestsText: (x.interests ?? []).join('\n'),
    custom: (x.custom ?? []) as CustomSection[],
    showSkillProficiency: x.showSkillProficiency ?? false,
  };
}

function patchCvExtra(d: CVProfile, patch: Partial<CVExtraPayload>): CVProfile {
  const prev = (d.cv_extra ?? {}) as CVExtraPayload;
  return { ...d, cv_extra: { ...prev, ...patch } };
}

import { cvProfileToExportSnapshot } from '@/lib/cv-export-snapshot';
import {
  CV_DRAFT_FORCE_KEY,
  CV_DRAFT_UPDATED_EVENT,
  clearCvDraft,
  hasCvDraft,
} from '@/lib/cv-draft-storage';

function draftFromJobSpecificCV(j: JobSpecificCV): CVProfile {
  return {
    id: j.id,
    user_id: j.user_id,
    name: j.name ?? 'Tailored CV',
    full_name: j.full_name,
    professional_title: j.professional_title,
    email: j.email,
    phone: j.phone,
    location: j.location,
    linkedin_url: j.linkedin_url,
    github_url: j.github_url,
    links: j.links ?? [],
    address: null,
    photo_url: null,
    summary: j.summary,
    experience: j.experience,
    education: j.education,
    skills: j.skills,
    projects: j.projects,
    certifications: j.certifications,
    languages: j.languages,
    awards: j.awards,
    referrals: [],
    section_visibility: {},
    is_complete: false,
    completion_percentage: 0,
    original_cv_file_url: null,
    preferred_template_id: j.preferred_template_id ?? 'classic',
    preferred_cl_template_id: 'cl-classic',
    created_at: j.created_at,
    updated_at: j.updated_at,
  } as CVProfile;
}

export default function CVTemplatePreviewPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const params = useParams();
  const templateId = typeof params.templateId === 'string' ? params.templateId : '';
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const jobCvId = searchParams.get('job_cv_id');
  const isJobMode = Boolean(jobCvId);

  const { data: coreVersions = [], isLoading: coreVersionsLoading } = useCoreCVVersions();
  const [selectedCoreCvId, setSelectedCoreCvId] = useState<string | null>(null);

  const { data: cv, isLoading: cvLoading, refetch } = useCVProfile(selectedCoreCvId);
  const {
    data: jobCv,
    isLoading: jobCvLoading,
    refetch: refetchJobCv,
  } = useJobSpecificCV(jobCvId ?? '');
  const { tier } = useSubscription();
  const { requirePremium, openGoPremium } = useRequirePremium();
  const [tab, setTab] = useState<CVFormTab>('photo');
  const [draft, setDraft] = useState<CVProfile | null>(null);
  const [accent, setAccent] = useState('#2563EB');
  const [previewHtml, setPreviewHtml] = useState<string>('');
  const previewUrl = usePreviewBlobUrl(previewHtml);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [exporting, setExporting] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<ExportFormat | null>(null);
  const [showUpdateCoreModal, setShowUpdateCoreModal] = useState(false);
  const [draftActive, setDraftActive] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const compute = () => setDraftActive(hasCvDraft());
    compute();
    const onUpdate = () => compute();
    window.addEventListener(CV_DRAFT_UPDATED_EVENT, onUpdate);
    return () => window.removeEventListener(CV_DRAFT_UPDATED_EVENT, onUpdate);
  }, []);

  useEffect(() => {
    if (isJobMode) return;
    if (draftActive) return;
    if (!coreVersionsLoading && coreVersions.length > 0) {
      setSelectedCoreCvId((prev) => prev ?? coreVersions[0]?.id ?? null);
    }
  }, [isJobMode, draftActive, coreVersionsLoading, coreVersions]);

  const { data: templates = [], isLoading: templatesLoading } = useCvTemplates();

  const templateMeta = templates.find((t) => t.id === templateId);
  const allowed = templateMeta
    ? canUseTemplate(templateMeta.available_tiers as SubscriptionTier[], tier)
    : false;

  useEffect(() => {
    if (!templatesLoading && templates.length > 0 && !templateMeta) {
      notFound();
    }
  }, [templatesLoading, templates.length, templateMeta]);

  useEffect(() => {
    const src = isJobMode ? jobCv : cv;
    if (!src) return;
    const profile = isJobMode
      ? draftFromJobSpecificCV(src as JobSpecificCV)
      : (src as CVProfile);
    setDraft((prev) => {
      if (prev?.id === profile.id && prev.updated_at === profile.updated_at) {
        return prev;
      }
      return structuredClone(profile) as CVProfile;
    });
  }, [cv, jobCv, isJobMode]);

  const refreshPreview = useCallback(async () => {
    if (!templateId || !draft) return;
    setPreviewBusy(true);
    try {
      const res = await fetch('/api/cv/preview-html', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          template_id: templateId,
          accent_color: accent,
          cv: cvProfileToExportSnapshot(draft),
        }),
      });
      if (!res.ok) {
        setPreviewHtml('');
        return;
      }
      setPreviewHtml(await res.text());
    } finally {
      setPreviewBusy(false);
    }
  }, [templateId, draft, accent, toast]);

  useEffect(() => {
    if (!templateId || templatesLoading) return;
    const t = window.setTimeout(() => {
      void refreshPreview();
    }, 450);
    return () => window.clearTimeout(t);
  }, [templateId, templatesLoading, refreshPreview]);

  async function save() {
    if (!draft) return;
    setSaveState('saving');
    if (isJobMode && jobCvId) {
      const res = await fetch(`/api/cv/job-specific/${jobCvId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: draft.full_name,
          professional_title: draft.professional_title,
          email: draft.email,
          phone: draft.phone,
          location: draft.location,
          linkedin_url: draft.linkedin_url,
          github_url: draft.github_url,
          links: draft.links ?? [],
          summary: draft.summary,
          experience: draft.experience,
          education: draft.education,
          skills: draft.skills,
          projects: draft.projects,
          certifications: draft.certifications,
          languages: draft.languages,
          awards: draft.awards,
          preferred_template_id: templateId,
          accent_color: accent,
          cv_extra: draft.cv_extra ?? {},
        }),
      });
      if (res.ok) {
        setSaveState('saved');
        await refetchJobCv();
        setTimeout(() => setSaveState('idle'), 2000);
        toast('Saved.', 'success');
      } else {
        setSaveState('idle');
        toast('We couldn’t save that. Please try again.', 'error');
      }
      return;
    }

    const forceOverwrite =
      sessionStorage.getItem(CV_DRAFT_FORCE_KEY) === '1';
    const res = await fetch('/api/cv', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        core_cv_id: draftActive ? undefined : selectedCoreCvId,
        create_new: draftActive,
        force_overwrite_existing: forceOverwrite,
        preferred_template_id: draftActive ? templateId : undefined,
        full_name: draft.full_name,
        professional_title: draft.professional_title,
        email: draft.email,
        phone: draft.phone,
        location: draft.location,
        linkedin_url: draft.linkedin_url,
        github_url: draft.github_url,
        links: draft.links ?? [],
        address: draft.address,
        photo_url: draft.photo_url,
        summary: draft.summary,
        // Ensure we never persist uploaded PDFs; we only keep extracted info.
        original_cv_file_url: null,
        section_visibility: draft.section_visibility,
        experience: draft.experience,
        education: draft.education,
        skills: draft.skills,
        projects: draft.projects,
        languages: draft.languages,
        certifications: draft.certifications,
        referrals: (draft.referrals ?? []).slice(0, 2),
        awards: draft.awards,
        cv_extra: draft.cv_extra ?? {},
      }),
    });
    if (res.ok) {
      setSaveState('saved');
      if (draftActive) {
        try {
          clearCvDraft();
        } catch {
          // ignore
        }
        try {
          const json = (await res.json()) as { cvProfile?: { id?: string } };
          if (json.cvProfile?.id) setSelectedCoreCvId(json.cvProfile.id);
        } catch {
          // ignore
        }
      }
      void queryClient.invalidateQueries({ queryKey: ['cv-versions'] });
      void refetch();
      setTimeout(() => setSaveState('idle'), 2000);
    } else {
      setSaveState('idle');
      toast('We couldn’t save that. Please try again.', 'error');
    }
  }

  async function updateCoreFromDraft() {
    if (!draft) return;
    setSaveState('saving');
    const res = await fetch('/api/cv', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        // In job-CV mode, avoid overwriting fields that we don't snapshot
        // (address/photo/referrals) by only patching job-CV table fields.
        ...(isJobMode
          ? {
              full_name: draft.full_name,
              professional_title: draft.professional_title,
              email: draft.email,
              phone: draft.phone,
              location: draft.location,
              linkedin_url: draft.linkedin_url,
              github_url: draft.github_url,
              links: draft.links ?? [],
              summary: draft.summary,
              experience: draft.experience,
              education: draft.education,
              skills: draft.skills,
              projects: draft.projects,
              languages: draft.languages,
              certifications: draft.certifications,
              awards: draft.awards,
                  // Ensure we never persist uploaded PDFs; we only keep extracted info.
                  original_cv_file_url: null,
              section_visibility: draft.section_visibility,
              cv_extra: draft.cv_extra ?? {},
            }
          : {
              full_name: draft.full_name,
              professional_title: draft.professional_title,
              email: draft.email,
              phone: draft.phone,
              location: draft.location,
              linkedin_url: draft.linkedin_url,
              github_url: draft.github_url,
              links: draft.links ?? [],
              address: draft.address,
              photo_url: draft.photo_url,
              summary: draft.summary,
                  // Ensure we never persist uploaded PDFs; we only keep extracted info.
                  original_cv_file_url: null,
              section_visibility: draft.section_visibility,
              experience: draft.experience,
              education: draft.education,
              skills: draft.skills,
              projects: draft.projects,
              languages: draft.languages,
              certifications: draft.certifications,
              referrals: (draft.referrals ?? []).slice(0, 2),
              awards: draft.awards,
              cv_extra: draft.cv_extra ?? {},
            }),
      }),
    });
    if (res.ok) {
      setSaveState('saved');
      void refetch();
      setTimeout(() => setSaveState('idle'), 2000);
      toast('Your main CV is updated.', 'success');
    } else {
      setSaveState('idle');
      toast('We couldn’t update your main CV. Please try again.', 'error');
    }
  }

  async function performExport(format: ExportFormat = 'pdf') {
    if (!draft || !templateId) return;
    setExporting(true);
    setExportingFormat(format);
    try {
      const result = await downloadCvExport(
        isJobMode
          ? {
              job_cv_id: jobCvId ?? undefined,
              template_id: templateId,
              accent_color: accent,
              cv_snapshot: cvProfileToExportSnapshot(draft),
            }
          : {
              id: cv?.id,
              template_id: templateId,
              accent_color: accent,
              cv_snapshot: cvProfileToExportSnapshot(draft),
            },
        format
      );
      if (result === 'upgrade_required') {
        openGoPremium(format === 'docx' ? 'docx' : 'export');
      } else if (result === 'error') {
        toast('The download didn’t work. Please try again.', 'error');
      }
    } finally {
      setExporting(false);
      setExportingFormat(null);
    }
  }

  function exportPdf(format: ExportFormat = 'pdf') {
    if (!draft || !templateId) return;
    if (!allowed) {
      openGoPremium('template');
      return;
    }
    const needsPremium =
      format === 'docx'
        ? !canAccessFeature(tier, 'docxExport')
        : !canAccessFeature(tier, 'pdfExport');
    if (needsPremium) {
      requirePremium(format === 'docx' ? 'docx' : 'export', () => {
        void performExport(format);
      });
      return;
    }
    void performExport(format);
  }

  const isLoading = isJobMode ? jobCvLoading : cvLoading;

  if (isLoading || templatesLoading) return <PageLoading />;

  if (isJobMode ? !jobCv : !cv) {
    return (
      <div className="cp-empty">
        <p className="cp-h2">{isJobMode ? 'We couldn’t find this CV.' : 'First, make a CV.'}</p>
        <p className="cp-soft">
          {isJobMode ? 'It may have been deleted.' : 'Then you can see it in any template.'}
        </p>
        <Link href={isJobMode ? '/documents' : '/cv/edit'} className="cp-btn" data-kind="blue">
          {isJobMode ? 'Your documents' : 'Make a CV'}
        </Link>
      </div>
    );
  }

  if (!draft) return <PageLoading />;

  const ex = readCvExtra(draft);

  return (
    <div className="space-y-7">
      <div>
        <BackLink href={isJobMode ? `/cv/templates?job_cv_id=${encodeURIComponent(jobCvId ?? '')}` : '/cv/templates'}>
          Templates
        </BackLink>
        <PageTitle
          size="small"
          soft="Your CV in this template."
          actions={
            <>
              <button
                type="button"
                className="cp-btn"
                data-kind="blue"
                disabled={saveState === 'saving'}
                onClick={() => void save()}
              >
                {saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? 'Saved' : 'Save'}
              </button>
              <ExportMenu
                busyFormat={exportingFormat}
                disabled={exporting}
                canExport={canAccessFeature(tier, 'pdfExport')}
                canDocx={canAccessFeature(tier, 'docxExport')}
                onExport={(format) => exportPdf(format)}
              />
              {isJobMode ? (
                <button type="button" className="cp-btn" data-kind="plain" onClick={() => setShowUpdateCoreModal(true)}>
                  Use for my main CV too
                </button>
              ) : null}
            </>
          }
        >
          {templateMeta?.name ?? 'Template'}.
        </PageTitle>
      </div>

      {!allowed ? (
        <p className="cp-panel !rounded-3xl !px-6 !py-4" data-tone="azure">
          You can look at this template for free. Downloading it needs Premium.
        </p>
      ) : null}

      <div className="flex flex-wrap items-end gap-x-9 gap-y-5">
        {!isJobMode && coreVersions.length > 1 ? (
          <label className="w-full max-w-[320px]">
            <span className="cp-label">CV</span>
            <select
              className="cp-field"
              value={selectedCoreCvId ?? ''}
              disabled={draftActive}
              onChange={(e) => setSelectedCoreCvId(e.target.value)}
            >
              {coreVersions.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name || v.full_name || 'My CV'}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <div>
          <span className="cp-label">Colour</span>
          <ColourDots value={accent} onChange={setAccent} />
        </div>
      </div>
      {draftActive && !isJobMode ? <p className="cp-soft">Your uploaded CV isn’t saved yet. Press Save to keep it.</p> : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,480px)]">
        <div className="grid min-w-0 gap-4 xl:grid-cols-[260px_1fr]">
          <Sidebar
            activeSection={tab}
            onSelect={setTab}
            cvData={profileToUniversalCV(draft)}
            sectionVisibility={draft.section_visibility ?? {}}
            onSectionVisibilityChange={(next: CVSectionVisibility) =>
              setDraft({ ...draft, section_visibility: next })
            }
          />
          <Card className="min-w-0 p-4 sm:p-6">
          <CVFormFields
            tab={tab}
            onTabChange={(id) => setTab(id as CVFormTab)}
            hideTabBar
            hideVisibilityPanel
            full_name={draft.full_name ?? ''}
            onFullName={(v) => setDraft({ ...draft, full_name: v })}
            professional_title={draft.professional_title ?? ''}
            onProfessionalTitle={(v) => setDraft({ ...draft, professional_title: v })}
            email={draft.email ?? ''}
            onEmail={(v) => setDraft({ ...draft, email: v })}
            phone={draft.phone ?? ''}
            onPhone={(v) => setDraft({ ...draft, phone: v })}
            location={draft.location ?? ''}
            onLocation={(v) => setDraft({ ...draft, location: v })}
            linkedin_url={draft.linkedin_url ?? ''}
            onLinkedinUrl={(v) => setDraft({ ...draft, linkedin_url: v })}
            github_url={draft.github_url ?? ''}
            onGithubUrl={(v) => setDraft({ ...draft, github_url: v })}
            links={draft.links ?? []}
            onLinksChange={(v) => setDraft({ ...draft, links: v })}
            address={draft.address ?? ''}
            onAddress={(v) => setDraft({ ...draft, address: v })}
            photo_url={draft.photo_url ?? ''}
            onPhotoUrl={(v) => setDraft({ ...draft, photo_url: v })}
            summary={draft.summary ?? ''}
            onSummary={(v) => setDraft({ ...draft, summary: v })}
            sectionVisibility={draft.section_visibility ?? {}}
            onSectionVisibilityChange={(next) =>
              setDraft({ ...draft, section_visibility: next })
            }
            experience={
              (draft.experience?.length ? draft.experience : []) as ExperienceEntry[]
            }
            onExperienceChange={(experience) => setDraft({ ...draft, experience })}
            education={(draft.education?.length ? draft.education : []) as EducationEntry[]}
            onEducationChange={(education) => setDraft({ ...draft, education })}
            skills={(draft.skills?.length ? draft.skills : []) as SkillCategory[]}
            onSkillsChange={(skills) => setDraft({ ...draft, skills })}
            showSkillProficiency={ex.showSkillProficiency}
            onShowSkillProficiencyChange={(show) =>
              setDraft(
                patchCvExtra(draft, { showSkillProficiency: show || undefined })
              )
            }
            projects={(draft.projects?.length ? draft.projects : []) as ProjectEntry[]}
            onProjectsChange={(projects) => setDraft({ ...draft, projects })}
            languages={(draft.languages?.length ? draft.languages : []) as LanguageEntry[]}
            onLanguagesChange={(languages) => setDraft({ ...draft, languages })}
            certifications={
              (draft.certifications?.length ? draft.certifications : []) as CertificationEntry[]
            }
            onCertificationsChange={(certifications) =>
              setDraft({ ...draft, certifications })
            }
            referrals={
              ((draft.referrals?.length ? draft.referrals : []) as ReferralEntry[]).slice(
                0,
                2
              )
            }
            onReferralsChange={(referrals) =>
              setDraft({ ...draft, referrals: referrals.slice(0, 2) })
            }
            awards={(draft.awards?.length ? draft.awards : []) as AwardEntry[]}
            onAwardsChange={(awards) => setDraft({ ...draft, awards })}
            publications={ex.publications}
            onPublicationsChange={(publications) =>
              setDraft(patchCvExtra(draft, { publications }))
            }
            research={ex.research}
            onResearchChange={(research) => setDraft(patchCvExtra(draft, { research }))}
            volunteer={ex.volunteer}
            onVolunteerChange={(volunteer) => setDraft(patchCvExtra(draft, { volunteer }))}
            interestsText={ex.interestsText}
            onInterestsTextChange={(text) =>
              setDraft(
                patchCvExtra(draft, {
                  interests: text
                    .split('\n')
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              )
            }
            custom={ex.custom}
            onCustomChange={(custom) => setDraft(patchCvExtra(draft, { custom }))}
            userTier={tier}
            templates={templates}
            selectedTemplateId={templateId}
            onTemplateChange={(nextId) => {
              const q = jobCvId ? `?job_cv_id=${encodeURIComponent(jobCvId)}` : '';
              router.push(`/cv/templates/${encodeURIComponent(nextId)}/preview${q}`);
            }}
            accent={accent}
            onAccentChange={setAccent}
          />
          </Card>
        </div>

        <div className="lg:sticky lg:top-20 lg:self-start">
          <div className="max-h-[80vh] overflow-y-auto overflow-x-hidden rounded-3xl bg-[var(--cp-ground)] p-3">
            {previewUrl || previewBusy ? (
              <DocumentPrintPreviewFrame src={previewUrl} title="CV preview" isLoading={previewBusy} />
            ) : (
              <div className="flex min-h-[320px] items-center justify-center p-4 text-center text-sm text-[var(--color-muted)]">
                We couldn’t draw the page. Change something to try again.
              </div>
            )}
          </div>
        </div>
      </div>
      {isJobMode ? (
        <Modal
          isOpen={showUpdateCoreModal}
          onClose={() => setShowUpdateCoreModal(false)}
          title="Replace your main CV?"
        >
          <p className="cp-soft">
            Your main CV will get the text of this one. What’s in your main CV now is lost.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <button
              type="button"
              className="cp-btn"
              data-kind="danger"
              onClick={() => {
                setShowUpdateCoreModal(false);
                void updateCoreFromDraft();
              }}
            >
              Replace it
            </button>
            <button type="button" className="cp-btn" onClick={() => setShowUpdateCoreModal(false)}>
              Keep both
            </button>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
