'use client';

import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/components/ui/toast';
import { apiFetch } from '@/lib/api-fetch';
import { defaultCoreCvDisplayName, resolveFullNameForCvTitle } from '@/lib/cv-display-name';

/** Makes an empty CV and opens it in the editor. */
export function useCreateBlankCv() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [creating, setCreating] = useState(false);

  const createCv = useCallback(async () => {
    setCreating(true);
    try {
      const [profile, account] = await Promise.all([
        apiFetch<{ full_name?: string | null } | null>('/api/cvs/profile').catch(() => null),
        apiFetch<{ full_name?: string | null }>('/api/account').catch(() => null),
      ]);
      const name = defaultCoreCvDisplayName(
        resolveFullNameForCvTitle(null, profile?.full_name, account?.full_name)
      );
      const cv = await apiFetch<{ id: string }>('/api/cvs', {
        method: 'POST',
        body: JSON.stringify({ name }),
      });
      void queryClient.invalidateQueries({ queryKey: ['all-cvs'] });
      void queryClient.invalidateQueries({ queryKey: ['cv-versions'] });
      router.push(`/cv/edit/${cv.id}`);
    } catch {
      toast('We couldn’t create your CV. Please try again.', 'error');
      setCreating(false);
    }
  }, [queryClient, router, toast]);

  return { createCv, creating };
}
