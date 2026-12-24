'use client';

import { Ring, Tick } from '@/components/app/parts';
import type { JobAnalysisResult } from '@/types';

export function matchWords(score: number): string {
  if (score >= 75) return 'A strong match.';
  if (score >= 50) return 'A fair match.';
  return 'A bit of a stretch.';
}

/** How well a CV suits a job, before anything is written. */
export function InsightPanel({ analysis }: { analysis: JobAnalysisResult }) {
  const good = analysis.whyGoodFit.slice(0, 3);
  const gaps = analysis.whyNotGoodFit.slice(0, 3);
  return (
    <section className="cp-panel app-match" aria-label="How well you match">
      <div className="app-match-top">
        <Ring value={analysis.matchPercentage} size={96} />
        <div>
          <h2 className="cp-h2">{matchWords(analysis.matchPercentage)}</h2>
          <p className="cp-soft">
            {[analysis.jobTitle, analysis.company].filter(Boolean).join(' at ') || 'Based on your CV and this job.'}
          </p>
        </div>
      </div>
      {good.length > 0 ? (
        <div>
          <h3 className="cp-h3 mb-3">Why you fit</h3>
          <ul className="cp-ticks">
            {good.map((line) => (
              <li key={line}>
                <Tick />
                {line}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {gaps.length > 0 ? (
        <div>
          <h3 className="cp-h3 mb-3">What’s missing</h3>
          <ul className="cp-soft list-disc space-y-2 pl-5">
            {gaps.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {analysis.keywords.length > 0 ? (
        <div>
          <h3 className="cp-h3 mb-3">Words the job uses</h3>
          <div className="cp-chips">
            {analysis.keywords.map((word) => (
              <span key={word} className="cp-tag">
                {word}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
