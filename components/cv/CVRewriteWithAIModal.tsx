'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { invalidateCreditQueries } from '@/hooks/useCredits';

const TONE_OPTIONS = [
  { value: 'professional', label: 'Professional' },
  { value: 'confident', label: 'Confident' },
  { value: 'motivated', label: 'Motivated' },
  { value: 'positive', label: 'Positive' },
  { value: 'natural_human', label: 'Natural' },
  { value: 'achievement_focused', label: 'Results first' },
  { value: 'creative', label: 'Creative' },
  { value: 'concise', label: 'Concise' },
  { value: 'formal', label: 'Formal' },
];

const WORD_LIMIT_OPTIONS = [
  { value: '10', label: '10 words' },
  { value: '30', label: '30 words' },
  { value: '60', label: '60 words' },
  { value: '100', label: '100 words' },
  { value: '150', label: '150 words' },
  { value: '200', label: '200 words' },
  { value: 'other', label: 'Another length' },
];

interface CVRewriteWithAIModalProps {
  isOpen: boolean;
  onClose: () => void;
  section: string;
  inputLabel: string;
  sourceText: string;
  extraContext?: string;
  onSelectSuggestion: (value: string) => void;
  /** When set, calls this instead of the API (e.g. guest must sign in). */
  onAuthRequired?: () => void;
}

type AISuggestion = {
  text: string;
  tone: string;
  why: string;
};

export function CVRewriteWithAIModal({
  isOpen,
  onClose,
  section,
  inputLabel,
  sourceText,
  extraContext,
  onSelectSuggestion,
  onAuthRequired,
}: CVRewriteWithAIModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedTones, setSelectedTones] = useState<string[]>(['professional']);
  const [wordLimitPreset, setWordLimitPreset] = useState('100');
  const [customWordLimit, setCustomWordLimit] = useState('100');
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<AISuggestion[]>([]);
  const [bestIndex, setBestIndex] = useState<number | null>(null);
  const [bestReason, setBestReason] = useState('');

  const words = sourceText.trim().split(/\s+/).filter(Boolean).length;
  const activeWordLimit = wordLimitPreset === 'other' ? customWordLimit : wordLimitPreset;

  function toggleTone(toneValue: string) {
    setSelectedTones((prev) => {
      if (prev.includes(toneValue)) {
        if (prev.length === 1) return prev;
        return prev.filter((t) => t !== toneValue);
      }
      return [...prev, toneValue];
    });
  }

  async function generateSuggestions() {
    if (onAuthRequired) {
      onAuthRequired();
      return;
    }
    if (!sourceText.trim()) {
      toast('Write something first, then we can improve it.', 'error');
      return;
    }
    const parsedWordLimit = Number(activeWordLimit);
    if (!Number.isFinite(parsedWordLimit) || parsedWordLimit < 5 || parsedWordLimit > 500) {
      toast('Pick a length between 5 and 500 words.', 'error');
      return;
    }
    setLoading(true);
    setSuggestions([]);
    setBestIndex(null);
    setBestReason('');
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tool: 'cv_rewrite_suggestions',
          payload: {
            section,
            input_label: inputLabel,
            text: sourceText,
            tones: selectedTones,
            word_limit: String(parsedWordLimit),
            context: extraContext ?? '',
          },
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        result?: {
          suggestions?: Array<string | { text?: string; tone?: string; why?: string }>;
          best_index?: number;
          best_reason?: string;
        };
      };
      if (!res.ok) {
        if (res.status === 402) {
          toast('You don’t have enough credits for this.', 'error');
          return;
        }
        toast('We couldn’t write suggestions just now. Please try again.', 'error');
        return;
      }
      const items = (json.result?.suggestions ?? [])
        .map((item) => {
          if (typeof item === 'string') {
            return { text: item, tone: 'Professional', why: 'Clear rewrite.' };
          }
          return {
            text: item.text ?? '',
            tone: item.tone ?? 'Professional',
            why: item.why ?? 'Clear rewrite.',
          };
        })
        .filter((s) => s.text.trim());
      if (!items.length) {
        toast('Nothing came back. Try another length or tone.', 'error');
        return;
      }
      setSuggestions(items.slice(0, 3));
      setBestIndex(
        typeof json.result?.best_index === 'number' &&
          json.result.best_index >= 0 &&
          json.result.best_index < 3
          ? json.result.best_index
          : null
      );
      setBestReason((json.result?.best_reason ?? '').trim());
      invalidateCreditQueries(queryClient);
    } catch {
      toast('We couldn’t write suggestions just now. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={suggestions.length ? 'Pick one' : 'Rewrite this'} className="max-w-xl">
      {suggestions.length > 0 ? (
        <>
          <ul className="flex flex-col gap-3">
            {suggestions.map((item, i) => (
              <li key={i} className="rounded-3xl bg-[var(--cp-ground)] p-5">
                {i === bestIndex ? (
                  <span className="cp-tag mb-2.5" data-tone="good">
                    Our pick
                  </span>
                ) : null}
                <p className="whitespace-pre-wrap">{item.text}</p>
                <p className="cp-small mt-2">{i === bestIndex && bestReason ? bestReason : item.why}</p>
                <button
                  type="button"
                  className="cp-btn mt-3.5"
                  data-kind={i === bestIndex ? 'blue' : 'card'}
                  data-size="small"
                  onClick={() => {
                    onSelectSuggestion(item.text);
                    onClose();
                  }}
                >
                  Use this
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="cp-btn mt-5" onClick={() => setSuggestions([])}>
            Try again
          </button>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void generateSuggestions();
          }}
        >
          <p className="cp-soft" style={{ marginBottom: 20 }}>
            {inputLabel}, {words} {words === 1 ? 'word' : 'words'} now. We’ll write three versions to choose from.
          </p>
          <span className="cp-label">How should it sound?</span>
          <div className="cp-chips" role="group" aria-label="Tone">
            {TONE_OPTIONS.map((tone) => (
              <button
                key={tone.value}
                type="button"
                className="cp-chip"
                aria-pressed={selectedTones.includes(tone.value)}
                disabled={loading}
                onClick={() => toggleTone(tone.value)}
              >
                {tone.label}
              </button>
            ))}
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <label>
              <span className="cp-label">How long?</span>
              <select
                className="cp-field"
                value={wordLimitPreset}
                disabled={loading}
                onChange={(e) => setWordLimitPreset(e.target.value)}
              >
                {WORD_LIMIT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            {wordLimitPreset === 'other' ? (
              <label>
                <span className="cp-label">Words</span>
                <input
                  className="cp-field"
                  type="number"
                  min={5}
                  max={500}
                  value={customWordLimit}
                  onChange={(e) => setCustomWordLimit(e.target.value)}
                />
              </label>
            ) : null}
          </div>
          <button type="submit" className="cp-btn mt-6" data-kind="blue" disabled={!sourceText.trim() || loading}>
            {loading ? 'Writing…' : 'Write three versions'}
          </button>
        </form>
      )}
    </Modal>
  );
}
