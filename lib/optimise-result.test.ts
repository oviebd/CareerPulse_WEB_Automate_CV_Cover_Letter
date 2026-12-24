import { describe, expect, it } from 'vitest';
import type { CVData } from '@/types';
import { getSampleCVData } from '@/lib/cv-sample-data';
import { setLabel } from '@/lib/cv-labels';
import { setPageLayout } from '@/lib/cv-page-layout';
import { marksFor, withMarks } from '@/lib/cv-text-format';
import {
  cvDataToOptimisedCvJson,
  keepOwnDesign,
  optimisedCvJsonToCvData,
  parseOptimisedCvText,
} from '@/lib/optimise-result';

function original(): CVData {
  let cv = structuredClone(getSampleCVData('#2563EB')) as CVData;
  cv.experience[0].numbered = true;
  cv = setPageLayout(setLabel(cv, 'experience', 'Work'), { spacing: 'compact' });
  const [first, second, third] = cv.experience[0].bullets;
  cv = withMarks(cv, 'experience.0.bullets.0', first, [{ from: 0, to: first.length, color: '#ff0000' }]);
  cv = withMarks(cv, 'experience.0.bullets.1', second, [{ from: 0, to: 5, bold: true }]);
  return withMarks(cv, 'experience.0.bullets.2', third, [{ from: 0, to: 5, bold: true }]);
}

describe('a job CV made by the AI', () => {
  it('keeps the design of the CV it was made from', () => {
    const cv = original();
    const answer = JSON.parse(JSON.stringify(cv)) as CVData;
    answer.experience[0].bullets[0] = 'Rewritten for the job';
    answer.experience[0].bullets[1] = 'Another sentence';
    delete answer.experience[0].numbered;
    delete answer.labels;
    delete answer.textFormats;
    answer.pageLayout = { spacing: 'relaxed' } as unknown as CVData['pageLayout'];

    const parsed = parseOptimisedCvText(JSON.stringify(keepOwnDesign(cv, answer)));
    if (!parsed.ok) throw new Error(parsed.message);
    const job = optimisedCvJsonToCvData(JSON.parse(cvDataToOptimisedCvJson(optimisedCvJsonToCvData(parsed.object))));
    const { bullets, numbered } = job.experience[0];
    expect(bullets[0]).toBe('Rewritten for the job');
    expect(numbered).toBe(true);
    expect(job.labels).toEqual({ experience: 'Work' });
    expect(job.pageLayout).toEqual(cv.pageLayout);
    expect(marksFor(job, 'experience.0.bullets.0', bullets[0])).toEqual([{ from: 0, to: bullets[0].length, color: '#ff0000' }]);
    expect(marksFor(job, 'experience.0.bullets.1', bullets[1])).toEqual([]);
    expect(marksFor(job, 'experience.0.bullets.2', bullets[2])).toEqual([{ from: 0, to: 5, bold: true }]);
  });

  it('copes with an answer that leaves things out', () => {
    const { personal, experience, education, skills } = original();
    const job = keepOwnDesign(original(), { personal, experience, education, skills } as CVData);
    expect(job.experience).toHaveLength(experience.length);
    expect(job.labels).toEqual({ experience: 'Work' });
  });
});
