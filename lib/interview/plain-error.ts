import { ApiError } from '@/lib/api-fetch';

/** What to tell someone when something in interview prep didn't work. */
export function plainInterviewError(error: unknown, otherwise: string): string {
  if (error instanceof ApiError) {
    if (error.code === 'CV_NOT_FOUND') return 'Add a CV in Documents first, then come back.';
    if (error.code === 'JOB_CONTEXT_INSUFFICIENT') return 'We need more about the job. Paste the full job description.';
    if (error.status === 402 || error.code === 'INSUFFICIENT_CREDITS') return 'You don’t have enough credits for this.';
    if (error.status === 429) return 'That was a lot at once. Wait a moment, then try again.';
  }
  return otherwise;
}
