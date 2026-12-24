'use client';

import { ArrowDown, ArrowLeftRight, ArrowUp, Eye, EyeOff } from 'lucide-react';
import type { CVFormTab } from '@/components/cv/CVFormFields';
import { SECTION_BY_ID } from '@/components/cv/premium/section-items';
import {
  canMoveSection,
  FIXED_SECTIONS,
  hiddenContacts,
  moveSection,
  resolvePageLayout,
  setContactHidden,
  setSectionSide,
} from '@/lib/cv-page-layout';
import { isCvSectionVisible, toggleCvSectionVisibility } from '@/lib/cv-section-visibility';
import { cvFormTabHasFilledContent } from '@/lib/cv-sidebar-content';
import type { TemplateId } from '@/src/types/cv.types';
import type { CVData } from '@/types';

/** Moves a section, hides it, or brings back what was hidden. */
export function SectionTools({
  cv,
  templateId,
  tab,
  onChange,
}: {
  cv: CVData;
  templateId: TemplateId;
  tab: CVFormTab;
  onChange: (change: (cv: CVData) => CVData) => void;
}) {
  if (tab === 'header') {
    const hidden = hiddenContacts(cv);
    if (!hidden.length) return null;
    return (
      <div className="pe-section-tools">
        <p>Hidden from your CV. Press one to show it again.</p>
        {hidden.map((c) => (
          <button
            key={c.key}
            type="button"
            className="pe-chip"
            onClick={() => onChange((v) => setContactHidden(v, c.key, false))}
          >
            <Eye aria-hidden />
            {c.label}
          </button>
        ))}
      </div>
    );
  }

  const section = SECTION_BY_ID.get(tab);
  if (!section || !cvFormTabHasFilledContent(tab, cv)) return null;
  const { label, visibilityKey } = section;
  const shown = !visibilityKey || isCvSectionVisible(visibilityKey, cv.sectionVisibility);
  const toggle = () =>
    onChange((v) => ({
      ...v,
      sectionVisibility: toggleCvSectionVisibility(v.sectionVisibility, visibilityKey!),
    }));

  if (!shown) {
    return (
      <div className="pe-section-tools">
        <p>This isn’t on your CV or in the PDF. Your text is saved.</p>
        <button type="button" className="pe-chip" onClick={toggle}>
          <Eye aria-hidden />
          Show on CV
        </button>
      </div>
    );
  }

  const layout = resolvePageLayout(cv, templateId);
  const inSide = layout.side.includes(tab);
  const movable = !FIXED_SECTIONS.includes(tab);
  const canHide = Boolean(visibilityKey) && tab !== 'address'; // the address is a contact detail
  if (!movable && !canHide) return null;
  return (
    <div className="pe-section-tools">
      {movable ? (
        <>
          <button
            type="button"
            className="pe-chip"
            aria-label={`Move ${label} up`}
            disabled={!canMoveSection(cv, templateId, tab, -1)}
            onClick={() => onChange((v) => moveSection(v, templateId, tab, -1))}
          >
            <ArrowUp aria-hidden />
            Up
          </button>
          <button
            type="button"
            className="pe-chip"
            aria-label={`Move ${label} down`}
            disabled={!canMoveSection(cv, templateId, tab, 1)}
            onClick={() => onChange((v) => moveSection(v, templateId, tab, 1))}
          >
            <ArrowDown aria-hidden />
            Down
          </button>
          {layout.canChangeColumns && layout.columns !== 'one' ? (
            <button
              type="button"
              className="pe-chip"
              aria-label={`Move ${label} to the ${inSide ? 'main' : 'side'} column`}
              onClick={() => onChange((v) => setSectionSide(v, templateId, tab, !inSide))}
            >
              <ArrowLeftRight aria-hidden />
              {inSide ? 'To main' : 'To side'}
            </button>
          ) : null}
        </>
      ) : null}
      {canHide ? (
        <button type="button" className="pe-chip" aria-label={`Hide ${label}`} onClick={toggle}>
          <EyeOff aria-hidden />
          Hide
        </button>
      ) : null}
    </div>
  );
}
