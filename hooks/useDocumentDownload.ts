'use client';

import { useCallback, useState } from 'react';
import { useToast } from '@/components/ui/toast';
import { useRequirePremium } from '@/hooks/useRequirePremium';
import { useSubscription } from '@/hooks/useSubscription';
import type { ExportFormat } from '@/lib/export-client';
import { canAccessFeature } from '@/lib/subscription';

/** Downloads a document, or offers Premium when the plan doesn't include it. */
export function useDocumentDownload(run: (format: ExportFormat) => Promise<string>) {
  const { tier } = useSubscription();
  const { toast } = useToast();
  const { requirePremium, openGoPremium } = useRequirePremium();
  const [busy, setBusy] = useState(false);
  const canPdf = canAccessFeature(tier, 'pdfExport');
  const canWord = canAccessFeature(tier, 'docxExport');

  const download = useCallback(
    (format: ExportFormat) => {
      const reason = format === 'docx' ? 'docx' : 'export';
      const go = async () => {
        setBusy(true);
        try {
          const result = await run(format);
          if (result === 'upgrade_required') openGoPremium(reason);
          else if (result === 'error') toast('The download didn’t work. Please try again.', 'error');
        } finally {
          setBusy(false);
        }
      };
      if (format === 'docx' ? canWord : canPdf) void go();
      else requirePremium(reason, () => void go());
    },
    [canPdf, canWord, openGoPremium, requirePremium, run, toast]
  );

  return { download, busy, canPdf, canWord };
}
