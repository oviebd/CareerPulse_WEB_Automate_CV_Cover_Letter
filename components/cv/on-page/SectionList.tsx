'use client';

import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import type { CVFormTab } from '@/components/cv/CVFormFields';
import {
  CORE_SECTION_IDS,
  OPTIONAL_SECTION_IDS,
  SECTION_BY_ID,
} from '@/components/cv/premium/section-items';
import { useGlide } from '@/hooks/useGlide';
import { sectionHint } from '@/lib/cv-editor-flow';
import { FIXED_SECTIONS, resolvePageLayout } from '@/lib/cv-page-layout';
import { isCvSectionVisible } from '@/lib/cv-section-visibility';
import { cvFormTabHasFilledContent } from '@/lib/cv-sidebar-content';
import type { TemplateId } from '@/src/types/cv.types';
import type { CVData } from '@/types';

const FIRST_TO_ADD = 4;

/** What is on the CV, in page order, and what can still be added. */
export function SectionList({
  cv,
  templateId,
  activeTab,
  onPick,
  onAdd,
}: {
  cv: CVData;
  templateId: TemplateId;
  activeTab: CVFormTab;
  onPick: (id: CVFormTab) => void;
  onAdd: (id: CVFormTab) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const listRef = useRef<HTMLElement>(null);
  const layout = resolvePageLayout(cv, templateId);

  const pageOrder: string[] = [...FIXED_SECTIONS, ...layout.main, ...layout.side];
  const place = (id: CVFormTab) => (pageOrder.includes(id) ? pageOrder.indexOf(id) : pageOrder.length);
  const all = [...CORE_SECTION_IDS, ...OPTIONAL_SECTION_IDS];
  const isOnCv = (id: CVFormTab) => id === 'header' || cvFormTabHasFilledContent(id, cv);
  const onCv = all.filter(isOnCv).sort((a, b) => place(a) - place(b));
  const toAdd = all.filter((id) => !isOnCv(id));

  useGlide(listRef, onCv.join());
  useEffect(() => {
    listRef.current
      ?.querySelector('[aria-current]')
      ?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [activeTab]);

  return (
    <nav ref={listRef} className="pe-list" aria-label="CV sections">
      <h2>On your CV</h2>
      {onCv.map((id) => {
        const { label, visibilityKey } = SECTION_BY_ID.get(id)!;
        const hidden = Boolean(visibilityKey) && !isCvSectionVisible(visibilityKey!, cv.sectionVisibility);
        return (
          <button
            key={id}
            type="button"
            className="pe-row"
            data-glide={id}
            data-hidden={hidden || undefined}
            aria-current={id === activeTab || undefined}
            onClick={() => onPick(id)}
          >
            {label}
            {hidden ? <span>Hidden</span> : null}
          </button>
        );
      })}
      {toAdd.length ? (
        <>
          <h2>Add to it</h2>
          {(showAll ? toAdd : toAdd.slice(0, FIRST_TO_ADD)).map((id) => (
            <button
              key={id}
              type="button"
              className="pe-row"
              data-add
              title={sectionHint(id).hint}
              aria-label={`Add ${SECTION_BY_ID.get(id)!.label}`}
              onClick={() => onAdd(id)}
            >
              {SECTION_BY_ID.get(id)!.label}
              <Plus aria-hidden />
            </button>
          ))}
          {toAdd.length > FIRST_TO_ADD ? (
            <button
              type="button"
              className="pe-row pe-row-more"
              aria-expanded={showAll}
              onClick={() => setShowAll((s) => !s)}
            >
              {showAll ? 'Show fewer' : 'Show more'}
            </button>
          ) : null}
        </>
      ) : null}
    </nav>
  );
}
