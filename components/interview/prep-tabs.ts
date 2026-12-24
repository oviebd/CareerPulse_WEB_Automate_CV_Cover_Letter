export type PrepTab = 'topics' | 'questions' | 'test';

/** Older links say "quiz" or "mock"; both are on one tab now. */
export function parsePrepTab(value: string | null): PrepTab {
  if (value === 'questions') return 'questions';
  return value === 'test' || value === 'quiz' || value === 'mock' ? 'test' : 'topics';
}
