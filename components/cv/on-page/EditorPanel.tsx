'use client';

import type { ReactNode } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { CVFormTab } from '@/components/cv/CVFormFields';
import { ScorePanel } from '@/components/cv/on-page/ScorePanel';
import { SectionTools } from '@/components/cv/on-page/SectionTools';
import { StylePanel, type PageStyle } from '@/components/cv/on-page/StylePanel';
import { SECTION_BY_ID } from '@/components/cv/premium/section-items';
import type { ATSReport } from '@/lib/cv-ats';
import { sectionHint } from '@/lib/cv-editor-flow';
import type { CVData } from '@/types';

export type PanelTab = 'edit' | 'design' | 'score';

const TABS: [PanelTab, string][] = [
  ['edit', 'Edit'],
  ['design', 'Design'],
  ['score', 'Score'],
];

/** Everything that isn't the page: the fields of one section, the look, and the score. */
export function EditorPanel({
  tab,
  onTab,
  open,
  onOpen,
  cv,
  style,
  section,
  form,
  report,
  onChange,
  onFix,
}: {
  tab: PanelTab;
  onTab: (tab: PanelTab) => void;
  /** On phones the panel can be folded away. */
  open: boolean;
  /** Set on phones. */
  onOpen?: (open: boolean) => void;
  cv: CVData;
  style: PageStyle;
  section: CVFormTab;
  /** The fields of `section`. */
  form: ReactNode;
  report: ATSReport;
  onChange: (change: (cv: CVData) => CVData) => void;
  onFix: (section: CVFormTab) => void;
}) {
  return (
    <aside className="pe-panel" data-closed={!open || undefined} aria-label="Edit panel">
      <div className="pe-tabs-row">
        <div className="pe-tabs" role="group" aria-label="Panel">
          <span
            className="pe-thumb"
            aria-hidden
            style={{ transform: `translateX(${TABS.findIndex(([id]) => id === tab) * 100}%)` }}
          />
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => {
                onTab(id);
                onOpen?.(true);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {onOpen ? (
          <button
            type="button"
            className="pe-tool"
            aria-expanded={open}
            aria-label={open ? 'Close the panel' : 'Open the panel'}
            onClick={() => onOpen(!open)}
          >
            {open ? <ChevronDown aria-hidden /> : <ChevronUp aria-hidden />}
          </button>
        ) : null}
      </div>
      {open ? (
        <div key={tab === 'edit' ? section : tab} className="pe-panel-body">
          {tab === 'edit' ? (
            <>
              <h2>{SECTION_BY_ID.get(section)?.label ?? 'Your CV'}</h2>
              <p>{sectionHint(section).hint}</p>
              <SectionTools cv={cv} templateId={style.templateId} tab={section} onChange={onChange} />
              <div className="pe-form">{form}</div>
            </>
          ) : tab === 'design' ? (
            <>
              <h2>Design</h2>
              <p>Your words stay the same. Only the look changes.</p>
              <StylePanel cv={cv} style={style} onLayout={onChange} />
            </>
          ) : (
            <ScorePanel report={report} onFix={onFix} />
          )}
        </div>
      ) : null}
    </aside>
  );
}
