'use client';

import { useState } from 'react';
import { useToast } from '@/components/ui/toast';
import { apiFetch } from '@/lib/api-fetch';

/** Opens the payment provider's own page for cards and invoices. */
export function useBillingPortal() {
  const { toast } = useToast();
  const [opening, setOpening] = useState(false);

  async function open() {
    setOpening(true);
    try {
      const { url } = await apiFetch<{ url: string }>('/api/billing/portal', { method: 'POST' });
      window.location.href = url;
    } catch {
      toast('We couldn’t open your payment details. Please try again.', 'error');
      setOpening(false);
    }
  }

  return { open: () => void open(), opening };
}
