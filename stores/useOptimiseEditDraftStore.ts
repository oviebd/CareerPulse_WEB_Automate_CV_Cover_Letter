import { create } from 'zustand';
import type {
  CoverLetterLength,
  CoverLetterTone,
  GenerationType,
  JobAnalysisResult,
} from '@/types';

const STORAGE_KEY = 'optimise_edit_draft_v1';

/** Passed from optimise result → job-specific CV editor when nothing is saved yet. */
export interface CvOptimiseEditDraft {
  cvContent: string;
  originalCvId: string;
  jobTitle?: string | null;
  companyName?: string | null;
  savedJobId?: string | null;
  savedCvId?: string | null;
  savedCoverLetterId?: string | null;
  coverLetter?: string;
  generationType?: GenerationType;
  jobDescription?: string;
  jobUrl?: string | null;
  analysis?: JobAnalysisResult | null;
  isTracked?: boolean;
  aiChangesSummary?: string | null;
  extractedKeywords?: string[];
  bulletsImproved?: number;
  coverLetterTone?: CoverLetterTone;
  coverLetterLength?: CoverLetterLength;
  coverLetterEmphasis?: string | null;
}

interface OptimiseEditDraftState {
  cvEditDraft: CvOptimiseEditDraft | null;
  setCvEditDraft: (draft: CvOptimiseEditDraft | null) => void;
}

function readStored(): CvOptimiseEditDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? ((JSON.parse(raw) as Partial<OptimiseEditDraftState>).cvEditDraft ?? null) : null;
  } catch {
    return null;
  }
}

function writeStored(cvEditDraft: CvOptimiseEditDraft | null) {
  if (typeof window === 'undefined') return;
  try {
    if (cvEditDraft) sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ cvEditDraft }));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* quota / private mode */
  }
}

export const useOptimiseEditDraftStore = create<OptimiseEditDraftState>((set) => ({
  cvEditDraft: readStored(),
  setCvEditDraft: (cvEditDraft) => {
    writeStored(cvEditDraft);
    set({ cvEditDraft });
  },
}));
