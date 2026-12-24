'use client';

import { Menu } from '@/components/app/parts';
import type { ExportFormat } from '@/lib/export-client';

export function DownloadMenu({
  busy,
  canPdf,
  canWord,
  onPick,
  triggerClass = 'cp-btn',
  up,
}: {
  busy: boolean;
  canPdf: boolean;
  canWord: boolean;
  onPick: (format: ExportFormat) => void;
  triggerClass?: string;
  up?: boolean;
}) {
  return (
    <Menu trigger={busy ? 'Preparing…' : 'Download'} triggerClass={triggerClass} up={up}>
      <button type="button" disabled={busy} onClick={() => onPick('pdf')}>
        <b>PDF</b>
        <small>{canPdf ? 'Best for sending' : 'With Premium'}</small>
      </button>
      <button type="button" disabled={busy} onClick={() => onPick('docx')}>
        <b>Word</b>
        <small>{canWord ? 'Best for changing later' : 'With Premium'}</small>
      </button>
    </Menu>
  );
}
