'use client';

import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import { useCVEditor } from '@/hooks/useCVEditor';
import { useCVEditorPreviewState } from '@/hooks/useCVEditorPreviewState';
import { useCVEditorFocusMode } from '@/hooks/useCVEditorFocusMode';
import { useOnPageEditing } from '@/hooks/useOnPageEditing';
import { useCVPreview } from '@/hooks/useCVPreview';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useAuthGate } from '@/hooks/useAuthGate';
import { useSubscription } from '@/hooks/useSubscription';
import { useRequirePremium } from '@/hooks/useRequirePremium';
import { useCvTemplates } from '@/hooks/useTemplates';
import { Button } from '@/components/ui/button';
import { CVEditorPanel } from '@/components/cv/CVEditorPanel';
import { CVEditorTopBar } from '@/components/cv/premium/CVEditorTopBar';
import { CVEditorShell } from '@/components/cv/premium/CVEditorShell';
import { CVPageEditor, PHONE_EDITOR } from '@/components/cv/on-page/CVPageEditor';
import { ATSDrawer } from '@/components/cv/premium/ATSDrawer';
import { EmptyCVGuide, ExportReadyNudge } from '@/components/cv/EmptyCVGuide';
import type { CVFormTab } from '@/components/cv/CVFormFields';
import type { CVSectionVisibility } from '@/types';
import { useToast } from '@/components/ui/toast';
import type { CVData } from '@/types';
import type { CVTemplate, SubscriptionTier } from '@/types';
import { canUseTemplate, canAccessFeature } from '@/lib/subscription';
import { buildATSReport } from '@/lib/cv-ats';
import { CV_EDITOR_CANVAS } from '@/lib/cv-editor-styles';
import { ExportMenu } from '@/components/shared/ExportMenu';
import { downloadCvExport, type ExportFormat } from '@/lib/export-client';
import { UnsavedLeaveModal } from '@/components/shared/UnsavedLeaveModal';
import { CvTitleModal } from '@/components/cv/CvTitleModal';
import { cloneCvData } from '@/lib/cv-clone';
import { cvCompletionPercent } from '@/lib/cv-sidebar-content';
import { ALL_TEMPLATE_IDS, TEMPLATE_CONFIGS } from '@/src/config/templateConfig';
import { normalizeTemplateId } from '@/src/utils/cvDefaults';
import { clearCvDraft } from '@/lib/cv-draft-storage';
import type { TemplateId } from '@/src/types/cv.types';

function previewPayloadFromCVData(d: CVData): Record<string, unknown> {
  return JSON.parse(JSON.stringify(d)) as Record<string, unknown>;
}

function buildSaveStatusLine({
  isDirty,
  isSaving,
  saveError,
  autosaveStatus,
}: {
  isDirty: boolean;
  isSaving: boolean;
  saveError: string | null;
  autosaveStatus: string;
}) {
  if (isSaving) return 'Saving…';
  if (saveError) return "Couldn't save";
  if (isDirty) return 'Unsaved changes';
  return 'Saved to account';
}

export function CVEditor() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const routeId = typeof params?.id === 'string' ? params.id : undefined;
  const coreCvIdFromQuery = searchParams.get('core_cv_id');

  useEffect(() => {
    if (coreCvIdFromQuery) {
      router.replace(`/cv/edit/${encodeURIComponent(coreCvIdFromQuery)}`);
    }
  }, [coreCvIdFromQuery, router]);

  const {
    cvId,
    isSaving,
    saveError,
    loadError,
    isLoading,
    isDirty,
    hasUnsavedWork,
    autosaveStatus,
    saveButtonLabel,
    flushAutosave,
    cancelAutosave,
    renameCv,
    editorState,
    setEditorState,
    reloadFromServer,
  } = useCVEditor({ cvIdFromRoute: routeId });

  const previewControl = useCVEditorPreviewState();
  const { requireAuth, authModal } = useAuthGate();
  const queryClient = useQueryClient();

  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaveSaving, setLeaveSaving] = useState(false);
  const [renameModalOpen, setRenameModalOpen] = useState(false);
  const [renameBusy, setRenameBusy] = useState(false);

  const { toast } = useToast();
  const { tier } = useSubscription();
  const { requirePremium, openGoPremium } = useRequirePremium();

  const cvData = editorState.cvData;
  const selectedTemplateId = editorState.preferred_template_id;
  const accent = editorState.accent_color;
  const fontFamily = editorState.font_family;
  const completionPct = useMemo(() => cvCompletionPercent(cvData), [cvData]);

  const setSelectedTemplateId = useCallback(
    (id: string) => {
      setEditorState((prev) => {
        const tid = normalizeTemplateId(id) as TemplateId;
        const cfg = TEMPLATE_CONFIGS[tid];
        return {
          ...prev,
          preferred_template_id: tid,
          cvData: {
            ...prev.cvData,
            meta: {
              ...prev.cvData.meta,
              templateId: tid,
              sectionOrder: [...cfg.sectionOrder],
              layout: cfg.layout === 'two-column' ? 'two-column' : 'single-column',
              showPhoto: cfg.showPhoto,
            },
          },
        };
      });
    },
    [setEditorState]
  );

  const setAccent = useCallback(
    (v: string) => {
      setEditorState((prev) => ({
        ...prev,
        accent_color: v,
        cvData: {
          ...prev.cvData,
          meta: { ...prev.cvData.meta, colorScheme: v },
        },
      }));
    },
    [setEditorState]
  );

  const setFontFamily = useCallback(
    (v: string) => {
      setEditorState((prev) => ({
        ...prev,
        font_family: v,
        cvData: {
          ...prev.cvData,
          meta: { ...prev.cvData.meta, fontFamily: v },
        },
      }));
    },
    [setEditorState]
  );

  const [exportingFormat, setExportingFormat] = useState<ExportFormat | null>(null);
  const [editorTab, setEditorTab] = useState<CVFormTab>('header');
  const [zoom, setZoom] = useState(100);
  const [previewPage, setPreviewPage] = useState(1);
  const [atsDrawerOpen, setAtsDrawerOpen] = useState(false);
  const [undoPast, setUndoPast] = useState<CVData[]>([]);
  const [undoFuture, setUndoFuture] = useState<CVData[]>([]);
  const burstStartRef = useRef<CVData | null>(null);
  const historyDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const allowUndoHistoryRef = useRef(false);
  const cvDataRef = useRef<CVData | null>(null);
  cvDataRef.current = cvData;

  useEffect(() => {
    allowUndoHistoryRef.current = false;
    const t = window.setTimeout(() => {
      allowUndoHistoryRef.current = true;
    }, 900);
    return () => window.clearTimeout(t);
  }, [routeId, cvId]);

  const { data: templates = [], isLoading: templatesLoading } = useCvTemplates();

  const catalogTid = normalizeTemplateId(selectedTemplateId) as TemplateId;
  const templateMeta = templates.find((t) => t.id === catalogTid) ?? null;
  const allowed =
    !ALL_TEMPLATE_IDS.includes(catalogTid)
      ? false
      : templateMeta
        ? canUseTemplate(templateMeta.available_tiers as SubscriptionTier[], tier)
        : true;

  const handleChange = useCallback(
    (data: CVData) => {
      setEditorState((prev) => {
        if (allowUndoHistoryRef.current) {
          if (burstStartRef.current === null) {
            burstStartRef.current = cloneCvData(prev.cvData);
          }
          if (historyDebounceRef.current) clearTimeout(historyDebounceRef.current);
          historyDebounceRef.current = setTimeout(() => {
            const snapshot = burstStartRef.current;
            burstStartRef.current = null;
            if (snapshot) {
              setUndoPast((p) => [...p.slice(-49), snapshot]);
              setUndoFuture([]);
            }
          }, 550);
        }
        return { ...prev, cvData: data };
      });
    },
    [setEditorState]
  );

  const page = useOnPageEditing({
    cvData,
    templateId: selectedTemplateId,
    onChange: handleChange,
    onTab: setEditorTab,
  });

  const undo = useCallback(() => {
    // Something was changed a moment ago and isn't in the history yet: undo just that.
    const pending = burstStartRef.current;
    const snapshot = pending ?? undoPast[undoPast.length - 1];
    if (!snapshot) return;
    page.actions.soon();
    if (historyDebounceRef.current) clearTimeout(historyDebounceRef.current);
    burstStartRef.current = null;
    // Read before the state changes: inside an updater the ref can already hold the undone CV.
    const cur = cvDataRef.current;
    if (!pending) setUndoPast((p) => p.slice(0, -1));
    if (cur) setUndoFuture((f) => [cloneCvData(cur), ...f].slice(0, 50));
    setEditorState((prev) => ({ ...prev, cvData: cloneCvData(snapshot) }));
  }, [undoPast, setEditorState, page.actions]);

  const redo = useCallback(() => {
    const next = undoFuture[0];
    if (!next) return;
    page.actions.soon();
    if (historyDebounceRef.current) clearTimeout(historyDebounceRef.current);
    burstStartRef.current = null;
    const cur = cvDataRef.current;
    setUndoFuture((f) => f.slice(1));
    if (cur) setUndoPast((p) => [...p.slice(-49), cloneCvData(cur)]);
    setEditorState((prev) => ({ ...prev, cvData: cloneCvData(next) }));
  }, [undoFuture, setEditorState, page.actions]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  useEffect(() => {
    if (templatesLoading || !templates.length) return;
    const tid = normalizeTemplateId(selectedTemplateId) as TemplateId;
    if (ALL_TEMPLATE_IDS.includes(tid)) return;
    setSelectedTemplateId(templates[0].id);
  }, [templatesLoading, templates, selectedTemplateId, setSelectedTemplateId]);

  const { focusMode, setFocusMode } = useCVEditorFocusMode(!isLoading && !loadError);
  const isPhone = useMediaQuery(PHONE_EDITOR);
  const onPage = focusMode === 'page';
  const { previewSrc, pageSrc, previewBusy, retry } = useCVPreview({
    cvData,
    templateId: selectedTemplateId,
    accent,
    fontFamily,
    ready: !templatesLoading,
    delay: 500,
    editing: onPage,
    phone: isPhone,
    page,
  });

  const handleBackClick = useCallback(() => {
    if (hasUnsavedWork) {
      setLeaveModalOpen(true);
      return;
    }
    router.push('/documents');
  }, [hasUnsavedWork, router]);

  const handleDiscardLeave = useCallback(() => {
    cancelAutosave();
    clearCvDraft();
    setLeaveModalOpen(false);
    router.push('/documents');
  }, [router, cancelAutosave]);

  const handleSaveAndLeave = useCallback(async () => {
    setLeaveSaving(true);
    try {
      const ok = await flushAutosave();
      if (ok) {
        setLeaveModalOpen(false);
        void queryClient.invalidateQueries({ queryKey: ['cv-versions'] });
        router.push('/documents');
      }
    } finally {
      setLeaveSaving(false);
    }
  }, [flushAutosave, queryClient, router]);

  async function performExport(format: ExportFormat = 'pdf', singleColumn = false) {
    if (!cvData || !selectedTemplateId) return;
    setExportingFormat(format);
    try {
      const result = await downloadCvExport(
        {
          id: cvId ?? undefined,
          template_id: selectedTemplateId,
          accent_color: accent,
          font_family: fontFamily,
          cv_snapshot: previewPayloadFromCVData(cvData),
          single_column: singleColumn,
        },
        format
      );
      if (result === 'upgrade_required') {
        openGoPremium(format === 'docx' ? 'docx' : 'export');
      } else if (result === 'error') {
        toast('Export failed.', 'error');
      }
    } finally {
      setExportingFormat(null);
    }
  }

  function runExport(format: ExportFormat = 'pdf', opts?: { singleColumn?: boolean }) {
    if (!cvData || !selectedTemplateId) return;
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
        void performExport(format, opts?.singleColumn);
      });
      return;
    }
    void performExport(format, opts?.singleColumn);
  }

  const selectedTemplateConfig = selectedTemplateId
    ? TEMPLATE_CONFIGS[selectedTemplateId as keyof typeof TEMPLATE_CONFIGS]
    : undefined;
  const highAtsRiskTemplate = (selectedTemplateConfig?.atsRisk ?? 'low') !== 'low';

  const ats = cvData
    ? buildATSReport(cvData)
    : { score: 0, summary: '', suggestions: [], sections: {} };

  const subtitleName = cvData?.personal?.fullName?.trim();
  const statusLine = buildSaveStatusLine({
    isDirty,
    isSaving,
    saveError,
    autosaveStatus,
  });

  if (loadError) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-900">
        <p className="font-medium">{loadError}</p>
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => void reloadFromServer()}>
          Retry
        </Button>
      </div>
    );
  }

  if (isLoading) {
    return <p className="text-sm text-[var(--color-muted)]">Loading profile…</p>;
  }

  const save = requireAuth(() => {
    void flushAutosave().then((ok) => {
      if (ok) void queryClient.invalidateQueries({ queryKey: ['cv-versions'] });
    });
  });

  const formPanel = (
    <CVEditorPanel
      value={cvData}
      onChange={handleChange}
      activeTab={editorTab}
      onActiveTabChange={setEditorTab}
      hideAtsBanner
      hideFormTabBar
      hideVisibilityPanel
      fieldsOnly={onPage}
      templates={templates}
      selectedTemplateId={selectedTemplateId}
      onTemplateChange={setSelectedTemplateId}
      accent={accent}
      onAccentChange={setAccent}
      fontFamily={fontFamily}
      onFontFamilyChange={setFontFamily}
      userTier={tier}
    />
  );

  const exportMenu = (look?: { label: string; triggerClassName: string }) => (
    <ExportMenu
      label="Export"
      {...look}
      busyFormat={exportingFormat}
      disabled={!cvData || !selectedTemplateId}
      canExport={canAccessFeature(tier, 'pdfExport')}
      canDocx={canAccessFeature(tier, 'docxExport')}
      highAtsRiskTemplate={highAtsRiskTemplate}
      onExport={(format, opts) => {
        requireAuth(() => {
          void runExport(format, opts);
        })();
      }}
    />
  );

  return (
    <div className="cv-editor-text-tune mx-auto max-w-[1800px] pb-24 md:pb-8">
      {authModal}
      <UnsavedLeaveModal
        isOpen={leaveModalOpen}
        onClose={() => setLeaveModalOpen(false)}
        onDiscard={handleDiscardLeave}
        onSaveAndLeave={() => void handleSaveAndLeave()}
        saving={leaveSaving}
        entityLabel="CV"
      />
      <CvTitleModal
        isOpen={renameModalOpen}
        defaultTitle={editorState.name?.trim() || ''}
        onClose={() => setRenameModalOpen(false)}
        onConfirm={async (title) => {
          setRenameBusy(true);
          try {
            const ok = await renameCv(title);
            if (ok) {
              setRenameModalOpen(false);
              void queryClient.invalidateQueries({ queryKey: ['cv-versions'] });
              void queryClient.invalidateQueries({ queryKey: ['all-cvs'] });
            }
          } finally {
            setRenameBusy(false);
          }
        }}
        isSubmitting={renameBusy}
        submitLabel="Save name"
      />
      <ATSDrawer open={atsDrawerOpen} onOpenChange={setAtsDrawerOpen} report={ats} />

      {onPage ? (
        <CVPageEditor
          name={editorState.name?.trim() || subtitleName || 'My CV'}
          status={saveError ? "Couldn't save" : statusLine === 'Saved to account' ? 'Saved' : statusLine}
          onRetrySave={saveError ? () => void flushAutosave() : undefined}
          onSave={save}
          onRename={cvId ? () => setRenameModalOpen(true) : undefined}
          backLabel="Back to Documents"
          onBack={handleBackClick}
          report={ats}
          history={{ canUndo: undoPast.length > 0, canRedo: undoFuture.length > 0, undo, redo }}
          download={exportMenu({ label: 'Download', triggerClassName: 'pe-primary' })}
          onFormView={() => setFocusMode('default')}
          cv={cvData}
          page={page}
          src={pageSrc}
          onRetryPage={retry}
          phone={isPhone}
          style={{
            templateId: catalogTid,
            onTemplate: (id) => {
              page.actions.soon();
              setSelectedTemplateId(id);
            },
            templates,
            tier,
            onLockedTemplate: () => openGoPremium('template'),
            accent,
            onAccent: (color) => {
              page.actions.soon();
              setAccent(color);
            },
            fontFamily,
            onFontFamily: (font) => {
              page.actions.soon();
              setFontFamily(font);
            },
          }}
          form={formPanel}
          activeTab={editorTab}
          onTab={setEditorTab}
          notice={
            templatesLoading || allowed ? undefined : (
              <p className="pe-caption">
                Your plan doesn’t include this template. You can edit here; downloading needs Pro.
              </p>
            )
          }
        />
      ) : (
        <>
          <CVEditorTopBar
            backHref="/documents"
            onBackClick={handleBackClick}
            title="Your main CV"
            subtitle={editorState.name?.trim() || subtitleName || 'Master CV — reused for every application'}
            caption={
              cvId
                ? 'Library name · click Rename to change'
                : subtitleName
                  ? 'Master CV — reused for every application'
                  : undefined
            }
            bottomRow={
              cvId ? (
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-muted)]">
                  <span className="truncate font-medium text-[var(--color-text-secondary)]">
                    {editorState.name}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => setRenameModalOpen(true)}
                  >
                    Rename
                  </Button>
                </div>
              ) : undefined
            }
            badge={
              hasUnsavedWork ? (
                <span className="cp-tag" data-tone="warn">
                  Unsaved
                </span>
              ) : null
            }
            atsScore={ats.score}
            onOpenAts={() => setAtsDrawerOpen(true)}
            undoRedo={{
              canUndo: undoPast.length > 0,
              canRedo: undoFuture.length > 0,
              onUndo: undo,
              onRedo: redo,
            }}
            previewToggle={{
              visible: previewControl.isPreviewActive,
              onToggle: previewControl.togglePreview,
            }}
            primaryAction={{
              label: saveButtonLabel,
              loading: isSaving,
              disabled: isSaving && !isDirty,
              highlight: isDirty,
              onClick: save,
            }}
            statusLine={
              <>
                {statusLine}
                {saveError ? <span className="text-[var(--color-danger)]"> · {saveError}</span> : null}
              </>
            }
            onRetrySave={saveError ? () => void flushAutosave() : undefined}
            focusMode={focusMode}
            onFocusModeChange={setFocusMode}
            trailingControls={exportMenu()}
          />

          <CVEditorShell
            focusMode={focusMode}
            onFocusModeChange={setFocusMode}
            editorTab={editorTab}
            onEditorTabChange={setEditorTab}
            cvData={cvData}
            previewControl={previewControl}
            onSectionVisibilityChange={(next: CVSectionVisibility) =>
              handleChange({ ...cvData, sectionVisibility: next })
            }
            editorCanvas={
              <div className={CV_EDITOR_CANVAS}>
                <EmptyCVGuide cvData={cvData} activeTab={editorTab} onGoToSection={setEditorTab} placement="top" />
                {formPanel}
                <EmptyCVGuide cvData={cvData} activeTab={editorTab} onGoToSection={setEditorTab} placement="bottom" />
              </div>
            }
            preview={{
              previewSrc,
              previewBusy,
              zoom,
              onZoomChange: setZoom,
              currentPage: previewPage,
              onPageChange: setPreviewPage,
              footerSlot: (
                <ExportReadyNudge
                  completion={completionPct}
                  busyFormat={exportingFormat}
                  canExport={canAccessFeature(tier, 'pdfExport')}
                  canDocx={canAccessFeature(tier, 'docxExport')}
                  exportDisabled={!cvData || !selectedTemplateId}
                  onExport={(format) => {
                    requireAuth(() => {
                      void runExport(format);
                    })();
                  }}
                />
              ),
            }}
            mobileBar={{
              primaryLabel: saveButtonLabel,
              primaryLoading: isSaving,
              primaryDisabled: isSaving,
              onPrimaryClick: save,
            }}
          />
        </>
      )}
    </div>
  );
}
