'use client';

import { useState } from 'react';
import { BackLink, PageTitle } from '@/components/app/parts';
import { CoverLetterTemplateThumb } from '@/components/cover-letter/CoverLetterTemplateThumb';
import { ColourDots, TemplateGallery } from '@/components/shared/TemplateGallery';
import { useToast } from '@/components/ui/toast';
import { useRequirePremium } from '@/hooks/useRequirePremium';
import { useSubscription } from '@/hooks/useSubscription';
import { useCoverLetterTemplates } from '@/hooks/useTemplates';
import { apiFetch } from '@/lib/api-fetch';
import { canUseTemplate } from '@/lib/subscription';
import { useAuthStore } from '@/stores/useAuthStore';
import type { SubscriptionTier } from '@/types';

export default function CoverLetterTemplatesPage() {
  const { toast } = useToast();
  const profile = useAuthStore((s) => s.profile);
  const setProfile = useAuthStore((s) => s.setProfile);
  const { tier } = useSubscription();
  const { openGoPremium } = useRequirePremium();
  const { data: templates = [], isLoading } = useCoverLetterTemplates();
  const [colour, setColour] = useState('#2563EB');
  const [saving, setSaving] = useState(false);
  const chosen = profile?.preferred_cl_template_id;

  async function choose(id: string, name: string) {
    setSaving(true);
    try {
      await apiFetch('/api/account', {
        method: 'PATCH',
        body: JSON.stringify({ preferred_cl_template_id: id }),
      });
      if (profile) setProfile({ ...profile, preferred_cl_template_id: id });
      toast(`New letters will use ${name}`, 'success');
    } catch {
      toast('We couldn’t save that. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  }

  const locked = (id: string) => {
    const row = templates.find((t) => t.id === id);
    return row ? !canUseTemplate(row.available_tiers as SubscriptionTier[], tier) : false;
  };

  return (
    <>
      <BackLink href="/documents?tab=cover-letters">Cover letters</BackLink>
      <PageTitle soft="Your words stay the same." actions={<ColourDots value={colour} onChange={setColour} />}>
        Letter looks.
      </PageTitle>
      <p className="cp-soft mt-6">Pick the one your new letters should start with.</p>
      {isLoading ? <div className="cp-wait mt-7 h-80" /> : null}
      <TemplateGallery
        looks={templates.map((t) => ({
          id: t.id,
          name: t.name,
          text: t.description ?? '',
          tag: chosen === t.id ? 'Your default' : locked(t.id) ? 'Premium' : '',
          tone: 'blue' as const,
        }))}
        page={(look) => (
          <CoverLetterTemplateThumb templateId={look.id} accent={colour} name={look.name} className="p-0" />
        )}
        actions={(look) =>
          locked(look.id) ? (
            <button type="button" className="cp-btn" data-kind="blue" onClick={() => openGoPremium('template')}>
              Get this with Premium
            </button>
          ) : (
            <button
              type="button"
              className="cp-btn"
              data-kind="blue"
              disabled={saving || chosen === look.id}
              onClick={() => void choose(look.id, look.name)}
            >
              {chosen === look.id ? 'This is your default' : 'Use for new letters'}
            </button>
          )
        }
      />
    </>
  );
}
