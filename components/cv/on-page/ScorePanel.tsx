'use client';

import { Check } from 'lucide-react';
import type { CVFormTab } from '@/components/cv/CVFormFields';
import { SECTION_BY_ID } from '@/components/cv/premium/section-items';
import type { ATSReport } from '@/lib/cv-ats';

function verdict(score: number): string {
  if (score >= 80) return 'A strong CV.';
  if (score >= 60) return 'Good, and close to strong.';
  if (score >= 40) return 'A fair start.';
  return 'Let’s build this up.';
}

/** How well the CV reads to hiring software, and what to do about it. */
export function ScorePanel({
  report,
  onFix,
}: {
  report: ATSReport;
  onFix: (section: CVFormTab) => void;
}) {
  const sections = Object.entries(report.sections) as [CVFormTab, { suggestions: string[] }][];
  const fixes = report.suggestions.map((text) => ({
    text,
    section: sections.find(([, s]) => s.suggestions.includes(text))![0],
  }));
  const done = sections.filter(([, s]) => s.suggestions.length === 0).map(([id]) => id);
  const nameOf = (id: CVFormTab) => SECTION_BY_ID.get(id)!.label;

  return (
    <div className="pe-score">
      <div className="pe-score-top">
        <div className="pe-ring" role="img" aria-label={`Score: ${report.score} out of 100`}>
          <svg viewBox="0 0 176 176" fill="none" aria-hidden>
            <circle cx="88" cy="88" r="78" stroke="var(--pe-hover)" strokeWidth="13" />
            <circle
              cx="88"
              cy="88"
              r="78"
              stroke="var(--pe-blue)"
              strokeWidth="13"
              strokeLinecap="round"
              pathLength="100"
              strokeDasharray={`${report.score} 100`}
              transform="rotate(-90 88 88)"
            />
          </svg>
          <b aria-hidden>{report.score}</b>
        </div>
        <h2>{verdict(report.score)}</h2>
        <p>How easily hiring software can read your CV and match it to a job.</p>
      </div>
      {fixes.map(({ text, section }) => (
        <div key={text} className="pe-fix">
          <div>
            <b>{nameOf(section)}</b>
            <p>{text}</p>
          </div>
          <button
            type="button"
            className="pe-dark"
            aria-label={`Fix ${nameOf(section)}: ${text}`}
            onClick={() => onFix(section)}
          >
            Fix
          </button>
        </div>
      ))}
      {done.map((id) => (
        <div key={id} className="pe-fix">
          <div>
            <b>{nameOf(id)}</b>
            <p>Nothing to fix.</p>
          </div>
          <span className="pe-done">
            <Check strokeWidth={3} aria-hidden />
          </span>
        </div>
      ))}
    </div>
  );
}
