/** What an AI feature is called on screen, from the name it is billed under. */
const NAMES: readonly (readonly [RegExp, string])[] = [
  [/interview|prep|quiz|session|topic/, 'Interview prep'],
  [/letter/, 'Cover letter'],
  [/rewrite|suggest|bullet/, 'Writing help'],
  [/ats|score/, 'CV score'],
  [/job_specific|optimi[sz]e|tailor/, 'CV for a job'],
  [/job/, 'Reading a job description'],
  [/extract|creation|upload|pars/, 'CV upload'],
];

export function usageName(feature: string | null | undefined): string {
  const key = (feature ?? '').toLowerCase();
  return NAMES.find(([pattern]) => pattern.test(key))?.[1] ?? 'AI help';
}

/** 24.3187 is more than anyone needs to know. */
export function plainCredits(value: number): string {
  return value.toLocaleString('en-GB', { maximumFractionDigits: value !== 0 && Math.abs(value) < 10 ? 1 : 0 });
}

export function longDate(iso: string | null | undefined): string {
  const date = iso ? new Date(iso) : null;
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : '';
}
