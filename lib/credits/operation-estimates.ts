/** Typical credit costs for user-facing estimates (see docs/ai-credits-and-usage-estimates.md). */
export type CreditOperationEstimate = {
  id: string;
  label: string;
  typicalCredits: number;
  detail?: string;
};

export const CREDIT_OPERATION_ESTIMATES: CreditOperationEstimate[] = [
  {
    id: 'job_specific_cv',
    label: 'A CV for a job',
    typicalCredits: 24,
    detail: 'Your CV, rewritten to match the job.',
  },
  {
    id: 'cover_letter',
    label: 'A cover letter',
    typicalCredits: 4,
    detail: 'A new letter for a job.',
  },
  {
    id: 'interview_prep_creation',
    label: 'Interview prep',
    typicalCredits: 35,
    detail: 'Topics, questions and answers for one job.',
  },
  {
    id: 'interview',
    label: 'A mock interview',
    typicalCredits: 28,
    detail: 'Questions, feedback and your report.',
  },
];

/** Wallet balance often needed to start job-specific CV (pre-call reservation; unused hold is released). */
export const JOB_SPECIFIC_CV_RESERVATION_NOTE_CREDITS = 45;
