'use client';

import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { CVEditorFocusMode } from '@/components/cv/premium/CVEditorTopBar';

const STORAGE_KEY = 'cv-editor-layout';

function readSavedLayout(): CVEditorFocusMode | null {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === 'page' || saved === 'default' ? saved : null;
  } catch {
    return null;
  }
}

/** Editor layout. Opens with the CV page to edit on; a layout people pick is remembered. */
export function useCVEditorFocusMode(
  /** The CV has loaded. */
  ready: boolean
) {
  const [mode, setMode] = useState<CVEditorFocusMode>('default');
  const decidedRef = useRef(false);

  useLayoutEffect(() => {
    if (!ready || decidedRef.current) return;
    decidedRef.current = true;
    setMode(readSavedLayout() ?? 'page');
  }, [ready]);

  const setFocusMode = useCallback((next: CVEditorFocusMode) => {
    decidedRef.current = true;
    setMode(next);
    if (next !== 'page' && next !== 'default') return;
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* storage is full or blocked: the choice lasts until the page is closed */
    }
  }, []);

  return { focusMode: mode, setFocusMode };
}
