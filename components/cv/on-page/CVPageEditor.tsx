'use client';

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  LayoutGrid,
  MoreHorizontal,
  Pencil,
  Redo2,
  Save,
  Tags,
  Undo2,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from 'lucide-react';
import { CVRewriteWithAIModal } from '@/components/cv/CVRewriteWithAIModal';
import { aiJobContextText, type AiJobContext, type CVFormTab } from '@/components/cv/CVFormFields';
import { SECTION_BY_ID } from '@/components/cv/premium/section-items';
import { EditorPanel, type PanelTab } from '@/components/cv/on-page/EditorPanel';
import { SectionList } from '@/components/cv/on-page/SectionList';
import { SelectionBox, boxKeyOf } from '@/components/cv/on-page/SelectionBox';
import { PageFrame, type PageFrameHandle } from '@/components/cv/on-page/PageFrame';
import { PageToolbar } from '@/components/cv/on-page/PageToolbar';
import type { PageStyle } from '@/components/cv/on-page/StylePanel';
import { CV_PHOTO_ACCEPT, useCvPhotoUpload } from '@/hooks/useCvPhotoUpload';
import { usePresence } from '@/hooks/usePresence';
import type { OnPageEditing } from '@/hooks/useOnPageEditing';
import type { ATSReport } from '@/lib/cv-ats';
import type { AddableSection } from '@/lib/cv-new-entry';
import { cleanPageText, pageFieldLabel, readCvText } from '@/lib/cv-on-page-edit';
import { isCvSectionVisible } from '@/lib/cv-section-visibility';
import { cvFormTabHasFilledContent } from '@/lib/cv-sidebar-content';
import { TEMPLATE_CONFIGS } from '@/src/config/templateConfig';
import type { CVData } from '@/types';
import './on-page.css';

/** Same as `.pe-frame .pe-box` in on-page.css. */
const BOX_WIDTH = 320;

const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5];

/** Below this width the CV is arranged for a phone. Same as in on-page.css. */
export const PHONE_EDITOR = '(max-width: 860px)';

export interface PageEditorMenuItem {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  disabled?: boolean;
}

export interface CVPageEditorProps {
  name: string;
  status: string;
  /** Set when saving failed. */
  onRetrySave?: () => void;
  onSave: () => void;
  onRename?: () => void;
  backLabel: string;
  onBack: () => void;
  report: ATSReport;
  history: { canUndo: boolean; canRedo: boolean; undo: () => void; redo: () => void };
  /** The download button. */
  download: ReactNode;
  menuItems?: PageEditorMenuItem[];
  keywords?: { count: number; open: boolean; onToggle: () => void };
  /** Shown above the page, such as the CV / cover letter tabs. */
  tabs?: ReactNode;
  /** Shown below the page. */
  notice?: ReactNode;
  onFormView: () => void;
  cv: CVData;
  page: OnPageEditing;
  src: string;
  /** Set when the page could not be loaded. */
  onRetryPage?: () => void;
  phone: boolean;
  style: PageStyle;
  /** The full form, for `activeTab`. */
  form: ReactNode;
  activeTab: CVFormTab;
  onTab: (tab: CVFormTab) => void;
  aiJobContext?: AiJobContext;
}

/** On phones the keyboard covers the bottom of the page; the tools stay above it. */
function useVisibleArea(active: boolean): CSSProperties | undefined {
  const [area, setArea] = useState<CSSProperties>();
  useEffect(() => {
    const view = window.visualViewport;
    if (!active || !view) {
      setArea(undefined);
      return;
    }
    const update = () => {
      const covered = window.innerHeight - view.height > 80 && view.scale === 1;
      setArea(covered ? { top: view.offsetTop, bottom: 'auto', height: view.height } : undefined);
    };
    update();
    view.addEventListener('resize', update);
    view.addEventListener('scroll', update);
    return () => {
      view.removeEventListener('resize', update);
      view.removeEventListener('scroll', update);
    };
  }, [active]);
  return area;
}

function MoreMenu({ items }: { items: PageEditorMenuItem[] }) {
  const [open, setOpen] = useState(false);
  const shown = usePresence(open || null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onBlur = () => setOpen(false); // a click on the page, which is its own window
    document.addEventListener('pointerdown', close);
    window.addEventListener('keydown', onKey);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', onBlur);
    };
  }, [open]);
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        type="button"
        className="pe-tool"
        aria-label="More"
        title="More"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <MoreHorizontal aria-hidden />
      </button>
      {shown.value ? (
        <div className="pe-menu" role="menu" data-closing={shown.closing || undefined}>
          {items.map(({ label, icon: Icon, onClick, disabled }) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              disabled={disabled}
              onClick={() => {
                setOpen(false);
                onClick();
              }}
            >
              <Icon aria-hidden />
              {label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** The full-screen CV editor: sections on the left, the CV itself to type on, and its details on the right. */
export function CVPageEditor(props: CVPageEditorProps) {
  const { cv, page, phone, style, history, activeTab, onTab } = props;
  const { selection, actions, loads } = page;

  const [panel, setPanel] = useState<PanelTab>('edit');
  const [panelOpen, setPanelOpen] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [rewritePath, setRewritePath] = useState<string | null>(null);
  const [pageCount, setPageCount] = useState(1);
  const deskRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<PageFrameHandle>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const photoUpload = useCvPhotoUpload();
  const area = useVisibleArea(phone);

  /** Shows the fields of a section, and where it is on the page. */
  const goTo = (id: CVFormTab) => {
    setPanel('edit');
    setPanelOpen(true);
    onTab(id);
    const { visibilityKey } = SECTION_BY_ID.get(id)!;
    const onPage =
      cvFormTabHasFilledContent(id, cv) &&
      (!visibilityKey || isCvSectionVisible(visibilityKey, cv.sectionVisibility));
    if (!onPage) actions.select(null);
    else actions.select(id === 'photo' ? { kind: 'photo', tab: id } : { kind: 'section', tab: id });
  };
  const add = (id: CVFormTab) => {
    setPanel('edit');
    setPanelOpen(!phone);
    onTab(id);
    if (id === 'photo') photoRef.current?.click();
    else actions.add(id as AddableSection);
  };

  // Whatever is pressed on the page can also be edited in the panel. On a phone,
  // typing on the page needs the room.
  const picked = selection && `${selection.tab} ${selection.kind}`;
  useEffect(() => {
    if (!picked) return;
    setPanel('edit');
    if (phone && !/ (section|photo)$/.test(picked)) setPanelOpen(false);
  }, [picked, phone]);

  // The page behind must not scroll along.
  useEffect(() => {
    const { style: root } = document.documentElement;
    const before = root.overflow;
    root.overflow = 'hidden';
    return () => {
      root.overflow = before;
    };
  }, []);

  // ── The box that belongs to what is selected, right below it ──────────────

  const boxKey = boxKeyOf(cv, selection);
  const box = usePresence(boxKey && selection ? { key: boxKey, selection } : null);
  const [boxAt, setBoxAt] = useState<{ key: string; left: number; top: number }>();
  const boxSelection = useRef(selection);
  boxSelection.current = selection;
  useLayoutEffect(() => {
    if (!boxKey) return;
    const place = () => {
      const sel = boxSelection.current;
      const layer = actions.layer();
      if (!sel || !layer) return;
      const rect = layer.rectOf(sel) ?? ('path' in sel && sel.path ? layer.placeOf(sel.path, sel.kind === 'newLink') : null);
      const at = rect && frameRef.current?.toFrame(rect);
      if (!at) return;
      const width = deskRef.current?.querySelector<HTMLElement>('.pe-sheet')?.offsetWidth ?? 794;
      const left = Math.max(0, Math.min(at.left, width - BOX_WIDTH));
      setBoxAt({ key: boxKey, left, top: at.bottom + 12 });
    };
    place();
    const sheet = deskRef.current?.querySelector('.pe-sheet');
    if (!sheet) return;
    const observer = new ResizeObserver(place);
    observer.observe(sheet);
    return () => observer.disconnect();
    // `loads`: a new page can have it somewhere else.
  }, [boxKey, loads, actions]);

  const placedTop = !phone && boxAt?.key === boxKey ? boxAt?.top : undefined;
  useEffect(() => {
    if (placedTop === undefined) return;
    deskRef.current?.querySelector('.pe-frame .pe-box')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [placedTop]);

  const selectionBox =
    box.value && (phone || boxAt?.key === box.value.key) ? (
      <SelectionBox
        key={box.value.key}
        cv={cv}
        selection={box.value.selection}
        actions={actions}
        phone={phone}
        style={phone ? undefined : boxAt}
        closing={box.closing}
      />
    ) : null;

  // ── Photo ─────────────────────────────────────────────────────────────────

  const setPhoto = (photo: string | undefined) =>
    actions.update((c) => ({ ...c, personal: { ...c.personal, photo } }));
  const choosePhoto = () => photoRef.current?.click();
  const photoMissing =
    activeTab === 'photo' && cv.personal.photo && !TEMPLATE_CONFIGS[style.templateId].showPhoto;

  const rewriteText = rewritePath ? readCvText(cv, rewritePath) : null;
  const sectionLabel = SECTION_BY_ID.get(activeTab)?.label ?? 'CV';

  const menu: PageEditorMenuItem[] = [
    ...(phone && props.keywords
      ? [{ label: 'Job keywords', icon: Tags, onClick: props.keywords.onToggle }]
      : []),
    ...(props.onRename ? [{ label: 'Rename', icon: Pencil, onClick: props.onRename }] : []),
    { label: 'Save now', icon: Save, onClick: props.onSave },
    ...(props.menuItems ?? []),
    { label: 'Form and preview', icon: LayoutGrid, onClick: props.onFormView },
  ];

  return createPortal(
    <div className="pe" style={area} data-typing={area ? '' : undefined}>
      <header className="pe-top">
        <button
          type="button"
          className="pe-tool"
          aria-label={props.backLabel}
          title={props.backLabel}
          onClick={props.onBack}
        >
          <ChevronLeft aria-hidden />
        </button>
        <div className="pe-title">
          <h1 title={props.name}>
            {props.onRename ? (
              <button type="button" aria-label={`Rename ${props.name}`} onClick={props.onRename}>
                {props.name}
              </button>
            ) : (
              props.name
            )}
          </h1>
          <div className="pe-status" role="status">
            {props.status}
            {props.onRetrySave ? (
              <button type="button" onClick={props.onRetrySave}>
                Try again
              </button>
            ) : null}
          </div>
        </div>
        <button
          type="button"
          className="pe-tool"
          aria-label="Undo"
          title="Undo"
          disabled={!history.canUndo}
          onClick={history.undo}
        >
          <Undo2 aria-hidden />
        </button>
        <button
          type="button"
          className="pe-tool"
          aria-label="Redo"
          title="Redo"
          disabled={!history.canRedo}
          onClick={history.redo}
        >
          <Redo2 aria-hidden />
        </button>
        {props.keywords ? (
          <button
            type="button"
            className="pe-tool pe-only-wide"
            data-keyword-popover-trigger="true"
            aria-pressed={props.keywords.open}
            onClick={props.keywords.onToggle}
          >
            <Tags aria-hidden />
            Job keywords
          </button>
        ) : null}
        <MoreMenu items={menu} />
        {props.download}
      </header>

      <div className="pe-work">
        <SectionList
          cv={cv}
          templateId={style.templateId}
          activeTab={activeTab}
          onPick={goTo}
          onAdd={add}
        />

        <div className="pe-stage">
          <PageToolbar
            cv={cv}
            templateId={style.templateId}
            accent={style.accent}
            page={page}
            onRewrite={setRewritePath}
            photo={{ busy: photoUpload.busy, onChoose: choosePhoto, onRemove: () => setPhoto(undefined) }}
          />
        <main
          ref={deskRef}
          className="pe-desk"
          onClick={(e) => {
            if (!(e.target as Element).closest('.pe-box, button, a')) actions.select(null);
          }}
        >
          {props.tabs}
          {photoUpload.error ? (
            <p className="pe-error" role="alert">
              {photoUpload.error}
            </p>
          ) : null}
          {props.onRetryPage ? (
            <p className="pe-caption" role="alert" style={{ marginBottom: 14 }}>
              The page couldn’t be updated. Your text is safe.{' '}
              <button type="button" className="pe-inline" onClick={props.onRetryPage}>
                Try again
              </button>
            </p>
          ) : null}
          {photoMissing ? (
            <p className="pe-caption" role="status" style={{ marginBottom: 14 }}>
              This template doesn’t show a photo. Pick another one in Design to show it.
            </p>
          ) : null}
          <PageFrame
            src={props.src}
            phone={phone}
            zoom={zoom}
            scrollRef={deskRef}
            handlers={page.handlers}
            drop={page.preview.drop}
            onPage={page.onPage}
            onPageCount={setPageCount}
            handleRef={frameRef}
          >
            {phone ? null : selectionBox}
          </PageFrame>
          <p className="pe-caption">
            {phone
              ? 'Arranged for your phone. The PDF keeps its A4 layout.'
              : `${pageCount > 1 ? `${pageCount} pages, ` : ''}A4. What you see here is what downloads as PDF.`}
          </p>
          {props.notice}
        </main>

          {phone ? null : (
            <div className="pe-zoom" role="group" aria-label="Zoom">
              <button
                type="button"
                className="pe-tool"
                aria-label="Zoom out"
                disabled={zoom === ZOOMS[0]}
                onClick={() => setZoom((z) => ZOOMS[ZOOMS.indexOf(z) - 1] ?? z)}
              >
                <ZoomOut aria-hidden />
              </button>
              <span>{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                className="pe-tool"
                aria-label="Zoom in"
                disabled={zoom === ZOOMS[ZOOMS.length - 1]}
                onClick={() => setZoom((z) => ZOOMS[ZOOMS.indexOf(z) + 1] ?? z)}
              >
                <ZoomIn aria-hidden />
              </button>
            </div>
          )}
          {phone ? selectionBox : null}
        </div>

        <EditorPanel
          tab={panel}
          onTab={setPanel}
          open={!phone || panelOpen}
          onOpen={phone ? setPanelOpen : undefined}
          cv={cv}
          style={style}
          section={activeTab}
          form={props.form}
          report={props.report}
          onChange={actions.update}
          onFix={goTo}
        />
      </div>

      <input
        ref={photoRef}
        type="file"
        accept={CV_PHOTO_ACCEPT}
        hidden
        aria-label="Photo"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          const url = file && (await photoUpload.upload(file));
          if (url) setPhoto(url);
        }}
      />

      {rewritePath && rewriteText !== null ? (
        <CVRewriteWithAIModal
          isOpen
          onClose={() => setRewritePath(null)}
          section={sectionLabel}
          inputLabel={pageFieldLabel(rewritePath)}
          sourceText={rewriteText}
          extraContext={aiJobContextText(props.aiJobContext)}
          onSelectSuggestion={(text) =>
            actions.replaceText(rewritePath, cleanPageText(text, !/\.bullets\.\d+$/.test(rewritePath)))
          }
        />
      ) : null}
    </div>,
    document.body
  );
}
