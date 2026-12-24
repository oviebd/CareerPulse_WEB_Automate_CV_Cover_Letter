'use client';

import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { LENGTHS, TONES } from '@/components/cover-letter/NewLetter';
import { CoverLetterTemplateThumb } from '@/components/cover-letter/CoverLetterTemplateThumb';
import { useRequirePremium } from '@/hooks/useRequirePremium';
import { canUseTemplate } from '@/lib/subscription';
import type { CoverLetterLength, CoverLetterTone, CVTemplate, SubscriptionTier } from '@/types';

export interface LetterFields {
  content: string;
  template: string;
  company: string;
  job: string;
  manager: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  city: string;
}

export interface RewriteWish {
  tone: CoverLetterTone;
  length: CoverLetterLength;
  highlight: string;
}

export const LETTER_COLOURS = [
  ['Azure', '#2563EB'],
  ['Teal', '#0F766E'],
  ['Violet', '#6D3FD1'],
  ['Berry', '#A8264E'],
  ['Ink', '#20242C'],
] as const;

type Tab = 'text' | 'details' | 'rewrite' | 'design';

const DETAILS: [keyof LetterFields, string, string?][] = [
  ['company', 'Company'],
  ['job', 'Job title'],
  ['manager', 'Hiring manager, if you know it'],
  ['name', 'Your name'],
  ['role', 'Your role'],
  ['email', 'Your email', 'email'],
  ['phone', 'Your phone', 'tel'],
  ['city', 'Your city'],
];

/** Everything about the letter that isn't typed on the page. */
export function LetterPanel({
  phone,
  fields,
  onChange,
  colour,
  onColour,
  templates,
  tier,
  rewriting,
  onRewrite,
  wish: firstWish,
}: {
  phone: boolean;
  fields: LetterFields;
  onChange: (patch: Partial<LetterFields>) => void;
  colour: string;
  onColour: (hex: string) => void;
  templates: CVTemplate[];
  tier: SubscriptionTier;
  rewriting: boolean;
  onRewrite: (wish: RewriteWish) => void;
  wish: RewriteWish;
}) {
  const { openGoPremium } = useRequirePremium();
  const [picked, setPicked] = useState<Tab | null>(null);
  const [open, setOpen] = useState(true);
  const [wish, setWish] = useState(firstWish);

  // On a phone the page is too small to type on, so the text gets its own tab.
  const tabs: [Tab, string][] = [
    ...(phone ? ([['text', 'Text']] as [Tab, string][]) : []),
    ['details', 'Details'],
    ['rewrite', 'Rewrite'],
    ['design', 'Design'],
  ];
  const tab = tabs.some(([id]) => id === picked) ? picked! : tabs[0][0];
  const shown = open || !phone;

  return (
    <aside
      className="pe-panel"
      data-closed={!shown || undefined}
      aria-label="Edit panel"
      style={{ '--tabs': tabs.length } as React.CSSProperties}
    >
      <div className="pe-tabs-row">
        <div className="pe-tabs" role="group" aria-label="Panel">
          <span
            className="pe-thumb"
            aria-hidden
            style={{ transform: `translateX(${tabs.findIndex(([id]) => id === tab) * 100}%)` }}
          />
          {tabs.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => {
                setPicked(id);
                setOpen(true);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {phone ? (
          <button
            type="button"
            className="pe-tool"
            aria-expanded={open}
            aria-label={open ? 'Close the panel' : 'Open the panel'}
            onClick={() => setOpen(!open)}
          >
            {open ? <ChevronDown aria-hidden /> : <ChevronUp aria-hidden />}
          </button>
        ) : null}
      </div>
      {shown ? (
        <div key={tab} className="pe-panel-body">
          {tab === 'text' ? (
            <>
              <h2>Your letter</h2>
              <p>Leave an empty line between paragraphs.</p>
              <div className="pe-stack">
                <textarea
                  aria-label="Letter text"
                  rows={12}
                  value={fields.content}
                  placeholder="Start writing here."
                  onChange={(e) => onChange({ content: e.target.value })}
                />
              </div>
            </>
          ) : tab === 'details' ? (
            <>
              <h2>Details</h2>
              <p>
                {phone ? 'Who it’s to, and who it’s from.' : 'Click the letter to edit its text. Change who it’s to and from here.'}
              </p>
              <div className="pe-stack">
                {DETAILS.map(([key, label, type]) => (
                  <label key={key} className="pe-field">
                    <span>{label}</span>
                    <input type={type ?? 'text'} value={fields[key]} onChange={(e) => onChange({ [key]: e.target.value })} />
                  </label>
                ))}
              </div>
            </>
          ) : tab === 'rewrite' ? (
            <>
              <h2>Rewrite</h2>
              <p>Pick a tone and length. You can undo it.</p>
              <div className="pe-stack">
                <div className="pe-field" role="group" aria-label="Tone">
                  <span>Tone</span>
                  <div className="pe-chips">
                    {TONES.map(([id, label]) => (
                      <button key={id} type="button" aria-pressed={wish.tone === id} onClick={() => setWish({ ...wish, tone: id })}>
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="pe-field" role="group" aria-label="Length">
                  <span>Length</span>
                  <div className="pe-choices">
                    {LENGTHS.map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        className="pe-choice"
                        aria-pressed={wish.length === id}
                        onClick={() => setWish({ ...wish, length: id })}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="pe-field">
                  <span>
                    Anything to highlight? <span>Optional</span>
                  </span>
                  <input value={wish.highlight} onChange={(e) => setWish({ ...wish, highlight: e.target.value })} />
                </label>
                <button type="button" className="pe-dark self-start" disabled={rewriting} onClick={() => onRewrite(wish)}>
                  {rewriting ? 'Rewriting your letter…' : 'Rewrite with AI'}
                </button>
              </div>
            </>
          ) : (
            <>
              <h2>Design</h2>
              <p>Match it to your CV, or give it its own look.</p>
              <div className="pe-style">
                <div className="pe-templates !mb-0" role="group" aria-label="Template">
                  {templates.map((t) => {
                    const allowed = canUseTemplate(t.available_tiers as SubscriptionTier[], tier);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        aria-pressed={t.id === fields.template}
                        onClick={() => (allowed ? onChange({ template: t.id }) : openGoPremium('template'))}
                      >
                        <span className="pe-template">
                          <CoverLetterTemplateThumb templateId={t.id} accent={colour} name={t.name} className="!p-0" />
                        </span>
                        {t.name}
                        {allowed ? null : <span className="pe-pro">Premium</span>}
                      </button>
                    );
                  })}
                </div>
                <div className="pe-field" role="group" aria-label="Colour">
                  <span>Colour</span>
                  <div className="pe-swatches">
                    {LETTER_COLOURS.map(([label, hex]) => (
                      <button
                        key={hex}
                        type="button"
                        className="pe-swatch"
                        style={{ background: hex }}
                        aria-label={label}
                        aria-pressed={colour === hex}
                        onClick={() => onColour(hex)}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      ) : null}
    </aside>
  );
}
