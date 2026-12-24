'use client';

import { useState, type ReactNode } from 'react';
import { RotateCcw } from 'lucide-react';
import { TemplateThumbnail } from '@/components/cv/TemplateThumbnail';
import type { CVData, CVTemplate, SubscriptionTier } from '@/types';
import type { TemplateId } from '@/src/types/cv.types';
import {
  CV_FONT_OPTIONS,
  TEMPLATE_CONFIGS,
  VISIBLE_TEMPLATE_IDS,
} from '@/src/config/templateConfig';
import { CV_ACCENT_SWATCH_NAMES, cvAccentSwatchName } from '@/lib/cv-accent';
import { hasOwnWording, resetWording } from '@/lib/cv-labels';
import { pruneTextFormats } from '@/lib/cv-text-format';
import { canUseTemplate } from '@/lib/subscription';
import {
  resolvePageLayout,
  setColumns,
  setPageLayout,
  SIDE_WIDTH,
  type ContactAlign,
  type PageColumns,
  type PageSpacing,
} from '@/lib/cv-page-layout';

export interface PageStyle {
  templateId: TemplateId;
  onTemplate: (id: TemplateId) => void;
  templates: CVTemplate[];
  tier: SubscriptionTier;
  /** Someone picked a template their plan doesn't include. */
  onLockedTemplate: () => void;
  accent: string;
  onAccent: (color: string) => void;
  fontFamily: string;
  onFontFamily: (font: string) => void;
}

const FIRST_TEMPLATES = 4;

function Choices<T extends string>({
  label,
  value,
  options,
  disabled,
  onPick,
  children,
}: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  disabled?: boolean;
  onPick: (value: T) => void;
  /** Picture above the name. */
  children?: (value: T) => ReactNode;
}) {
  return (
    <div className="pe-field" role="group" aria-label={label}>
      <span>{label}</span>
      <div className="pe-choices">
        {options.map(([id, name]) => (
          <button
            key={id}
            type="button"
            className="pe-choice"
            aria-pressed={value === id}
            disabled={disabled}
            onClick={() => onPick(id)}
          >
            {children?.(id)}
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

const COLUMNS = [
  ['one', 'One'],
  ['left', 'Side left'],
  ['right', 'Side right'],
] as const;
const SPACING = [
  ['compact', 'Compact'],
  ['normal', 'Normal'],
  ['roomy', 'Roomy'],
] as const;
const ALIGN = [
  ['left', 'Left'],
  ['center', 'Centre'],
  ['right', 'Right'],
] as const;

function ColumnsPicture({ columns }: { columns: PageColumns }) {
  const line = { one: null, left: 11, right: 19 }[columns];
  return (
    <svg viewBox="0 0 30 38" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <rect x="1" y="1" width="28" height="36" rx="3" />
      {line === null ? (
        <path d="M6 9h18M6 15h18M6 21h18M6 27h12" />
      ) : (
        <path
          d={
            columns === 'left'
              ? `M${line} 1v36M4.5 9h3M4.5 15h3M15 9h10M15 15h10M15 21h10M15 27h6`
              : `M${line} 1v36M22.5 9h3M22.5 15h3M5 9h10M5 15h10M5 21h10M5 27h6`
          }
        />
      )}
    </svg>
  );
}

export function StylePanel({
  cv,
  style,
  onLayout,
}: {
  cv: CVData;
  style: PageStyle;
  onLayout: (change: (cv: CVData) => CVData) => void;
}) {
  const { templateId, templates, tier, accent } = style;
  const layout = resolvePageLayout(cv, templateId);
  const [showAll, setShowAll] = useState(false);
  const first = VISIBLE_TEMPLATE_IDS.slice(0, FIRST_TEMPLATES);
  const templateIds = showAll
    ? [...new Set([templateId, ...VISIBLE_TEMPLATE_IDS])]
    : first.includes(templateId)
      ? first
      : [templateId, ...first.slice(0, -1)];
  const isAllowed = (id: TemplateId) =>
    canUseTemplate(templates.find((t) => t.id === id)?.available_tiers ?? ['free', 'pro'], tier);
  const colors = Object.keys(CV_ACCENT_SWATCH_NAMES);
  const known = colors.some((c) => c.toLowerCase() === accent.toLowerCase());

  return (
    <div className="pe-style">
      <div>
        <div className="pe-templates" role="group" aria-label="Template">
          {templateIds.map((id) => {
            const name = templates.find((t) => t.id === id)?.name ?? TEMPLATE_CONFIGS[id].label;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={id === templateId}
                onClick={() => (isAllowed(id) ? style.onTemplate(id) : style.onLockedTemplate())}
              >
                <span className="pe-template" aria-hidden>
                  <TemplateThumbnail templateId={id} accent={accent} name="" />
                </span>
                {name}
                {isAllowed(id) ? null : <span className="pe-pro">Pro</span>}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="pe-wide"
          aria-expanded={showAll}
          onClick={() => setShowAll((all) => !all)}
        >
          {showAll ? 'Show fewer' : 'See all templates'}
        </button>
      </div>

      <label className="pe-field">
        Font
        <select value={style.fontFamily} onChange={(e) => style.onFontFamily(e.target.value)}>
          {(CV_FONT_OPTIONS as readonly string[]).includes(style.fontFamily) ? null : (
            <option value={style.fontFamily}>{style.fontFamily || 'Template font'}</option>
          )}
          {CV_FONT_OPTIONS.map((font) => (
            <option key={font} value={font}>
              {font}
            </option>
          ))}
        </select>
      </label>

      <div className="pe-field" role="group" aria-label="Colour">
        <span>Colour</span>
        <div className="pe-swatches">
          {(known ? colors : [accent, ...colors]).map((color) => (
            <button
              key={color}
              type="button"
              className="pe-swatch"
              style={{ background: color }}
              aria-label={cvAccentSwatchName(color)}
              title={cvAccentSwatchName(color)}
              aria-pressed={color.toLowerCase() === accent.toLowerCase()}
              onClick={() => style.onAccent(color)}
            />
          ))}
        </div>
      </div>

      <Choices<PageColumns>
        label="Columns"
        value={layout.columns}
        options={COLUMNS}
        disabled={!layout.canChangeColumns}
        onPick={(columns) => onLayout((c) => setColumns(c, templateId, columns))}
      >
        {(columns) => <ColumnsPicture columns={columns} />}
      </Choices>
      {layout.canChangeColumns ? null : (
        <p className="pe-hint">This template has its own columns. Pick another one to change them.</p>
      )}

      {layout.columns !== 'one' && layout.canChangeColumns ? (
        <label className="pe-field">
          <span className="pe-field-name">
            Side column width <span>{layout.sideWidth}%</span>
          </span>
          <input
            type="range"
            min={SIDE_WIDTH.min}
            max={SIDE_WIDTH.max}
            value={layout.sideWidth}
            onChange={(e) => {
              const sideWidth = Number(e.target.value);
              onLayout((c) => setPageLayout(c, { sideWidth }));
            }}
          />
        </label>
      ) : null}

      <Choices<PageSpacing>
        label="Spacing"
        value={layout.spacing}
        options={SPACING}
        onPick={(spacing) => onLayout((c) => setPageLayout(c, { spacing }))}
      />
      <Choices<ContactAlign>
        label="Contact details"
        value={layout.contactAlign}
        options={ALIGN}
        onPick={(contactAlign) => onLayout((c) => setPageLayout(c, { contactAlign }))}
      />

      {hasOwnWording(cv) ? (
        <div className="pe-field">
          <span>Headings and labels</span>
          <button
            type="button"
            className="pe-wide"
            onClick={() => onLayout((c) => pruneTextFormats(resetWording(c)))}
          >
            <RotateCcw aria-hidden />
            Restore original wording
          </button>
        </div>
      ) : null}
    </div>
  );
}
