'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { clock } from '@/hooks/useSessionClock';
import { useVoiceCapture } from '@/hooks/useVoiceCapture';

export interface Answer {
  text_answer?: string;
  transcript?: string;
  audio_path?: string;
}

const WAVE = Array.from({ length: 27 }, (_, k) => ({
  '--k': k % 5,
  '--h': 0.25 + 0.7 * Math.abs(Math.sin(k * 1.7) * Math.cos(k * 0.6)),
})) as unknown as CSSProperties[];

/** Answer out loud, or type. Spoken words can be checked before they are sent. */
export function AnswerBox({
  sessionId,
  draft,
  onDraft,
  onSend,
}: {
  sessionId: string;
  draft: string;
  onDraft: (text: string) => void;
  onSend: (answer: Answer) => void;
}) {
  const voice = useVoiceCapture(sessionId);
  const [text, setText] = useState(draft);
  const [typing, setTyping] = useState(Boolean(draft));
  const [spoken, setSpoken] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const listening = voice.voiceState === 'listening';
  const working = voice.voiceState === 'processing';

  useEffect(() => {
    if (!listening) return;
    setSeconds(0);
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [listening]);

  function change(next: string) {
    setText(next);
    onDraft(next);
  }

  async function stop() {
    await voice.stopListening();
    setSpoken(true);
    setTyping(true);
  }

  // The words can still arrive just after the recording stops.
  const { transcript, voiceState, setTranscript } = voice;
  useEffect(() => {
    if (voiceState !== 'transcript_ready' || !transcript) return;
    const next = [text.trim(), transcript].filter(Boolean).join(' ');
    setText(next);
    onDraft(next);
    setTranscript('');
  }, [voiceState, transcript, setTranscript, onDraft, text]);

  function send() {
    const answer = text.trim();
    if (!answer) return;
    onSend(voice.audioPath ? { transcript: answer, audio_path: voice.audioPath } : { text_answer: answer });
  }

  if (!typing) {
    return (
      <>
        <div className="flex flex-col items-center gap-5">
          <div className="prep-wave" data-on={listening || undefined} aria-hidden>
            {WAVE.map((style, k) => (
              <i key={k} style={style} />
            ))}
          </div>
          <button
            type="button"
            className="prep-mic"
            data-on={listening || undefined}
            aria-label={listening ? 'Stop recording' : 'Start recording'}
            disabled={working}
            onClick={() => void (listening ? stop() : voice.startListening())}
          >
            <svg width="34" height="34" viewBox="0 0 34 34" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
              {listening ? (
                <rect x="10" y="10" width="14" height="14" rx="3" fill="currentColor" stroke="none" />
              ) : (
                <>
                  <rect x="12" y="4" width="10" height="17" rx="5" fill="currentColor" stroke="none" />
                  <path d="M7 16.5a10 10 0 0 0 20 0M17 26.5V31" />
                </>
              )}
            </svg>
          </button>
          <p className="cp-soft min-h-[25px] text-center" role="status">
            {working
              ? 'Saving your answer…'
              : listening
                ? 'Listening. Tap when you’re done.'
                : voice.blocked
                  ? 'We can’t use your microphone. Allow it in your browser, or type instead.'
                  : 'Tap to answer out loud'}
          </p>
          {listening ? (
            <p className="cp-soft -mt-3" aria-hidden>
              {clock(seconds)}
            </p>
          ) : null}
        </div>
        {listening || working ? null : (
          <button type="button" className="cp-btn" onClick={() => setTyping(true)}>
            Type instead
          </button>
        )}
      </>
    );
  }

  return (
    <>
      <div className="flex w-full flex-col items-center gap-3">
        <textarea
          rows={7}
          aria-label="Your answer"
          placeholder="Type your answer…"
          autoFocus
          value={text}
          onChange={(e) => change(e.target.value)}
        />
        {spoken ? (
          <p className="cp-soft" role="status">
            {text.trim()
              ? 'Check the words, then send your answer.'
              : 'Your browser couldn’t turn that into words. Please type your answer.'}
          </p>
        ) : null}
      </div>
      <div className="app-actions justify-center">
        <button type="button" className="cp-btn" data-kind="white" disabled={!text.trim()} onClick={send}>
          Send my answer
        </button>
        <button type="button" className="cp-btn" onClick={() => setTyping(false)}>
          {spoken || text.trim() ? 'Say more' : 'Speak instead'}
        </button>
      </div>
    </>
  );
}
