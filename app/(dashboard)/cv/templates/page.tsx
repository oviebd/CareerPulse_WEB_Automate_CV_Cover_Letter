'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Chips, Menu, PageTitle } from '@/components/app/parts';
import { TemplateThumbnail } from '@/components/cv/TemplateThumbnail';
import { ColourDots, TemplateGallery, type Look } from '@/components/shared/TemplateGallery';
import { useToast } from '@/components/ui/toast';
import { useCoreCVVersions } from '@/hooks/useCV';
import { useCreateBlankCv } from '@/hooks/useCreateBlankCv';
import { useRequirePremium } from '@/hooks/useRequirePremium';
import { useSubscription } from '@/hooks/useSubscription';
import { useCvTemplates } from '@/hooks/useTemplates';
import { apiFetch } from '@/lib/api-fetch';
import { canUseTemplate } from '@/lib/subscription';
import { TEMPLATE_CONFIGS, VISIBLE_TEMPLATE_IDS } from '@/src/config/templateConfig';
import type { TemplateId } from '@/src/types/cv.types';
import type { SubscriptionTier } from '@/types';

type Filter = 'all' | 'safe' | 'art';

const NOTES: Record<Filter, string> = {
  all: 'Tap a template to see it larger.',
  safe: 'The easiest for hiring software (ATS) to read. Best for online applications.',
  art: 'More visual. Best when a person will read it first.',
};

const isSafe = (id: TemplateId) => TEMPLATE_CONFIGS[id].atsRisk === 'low';

function Templates() {
  const router = useRouter();
  const jobCvId = useSearchParams().get('job_cv_id');
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { tier } = useSubscription();
  const { openGoPremium } = useRequirePremium();
  const { data: rows = [] } = useCvTemplates();
  const { data: cvs = [] } = useCoreCVVersions();
  const { createCv, creating } = useCreateBlankCv();
  const [filter, setFilter] = useState<Filter>('all');
  const [colour, setColour] = useState('#2563EB');
  const [using, setUsing] = useState(false);

  const locked = (id: string) => {
    const tiers = rows.find((t) => t.id === id)?.available_tiers as SubscriptionTier[] | undefined;
    return tiers ? !canUseTemplate(tiers, tier) : false;
  };

  async function useFor(templateId: string, cvId: string) {
    setUsing(true);
    try {
      await apiFetch(`/api/cvs/${cvId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          preferred_template_id: templateId,
          accent_color: TEMPLATE_CONFIGS[templateId as TemplateId].templateAccent ?? colour,
        }),
      });
      void queryClient.invalidateQueries({ queryKey: ['all-cvs'] });
      void queryClient.invalidateQueries({ queryKey: ['cv-versions'] });
      void queryClient.invalidateQueries({ queryKey: ['cv-profile'] });
      router.push(`/cv/edit/${cvId}`);
    } catch {
      toast('We couldn’t change the template. Please try again.', 'error');
      setUsing(false);
    }
  }

  const looks: Look[] = VISIBLE_TEMPLATE_IDS.filter(
    (id) => filter === 'all' || isSafe(id) === (filter === 'safe')
  ).map((id) => ({
    id,
    name: TEMPLATE_CONFIGS[id].label,
    text: TEMPLATE_CONFIGS[id].description,
    tag: locked(id) ? 'Premium' : isSafe(id) ? 'ATS-safe' : 'Design-first',
    tone: locked(id) ? 'blue' : isSafe(id) ? 'good' : undefined,
    note: isSafe(id)
      ? 'ATS-safe: easy for hiring software to read.'
      : 'Design-first: best when a person reads it first.',
  }));
  const safeCount = VISIBLE_TEMPLATE_IDS.filter(isSafe).length;

  const useButton = (id: string) => {
    if (locked(id)) {
      return (
        <button type="button" className="cp-btn" data-kind="blue" onClick={() => openGoPremium('template')}>
          Get this with Premium
        </button>
      );
    }
    if (jobCvId) {
      return (
        <Link
          href={`/cv/templates/${id}/preview?job_cv_id=${encodeURIComponent(jobCvId)}`}
          className="cp-btn"
          data-kind="blue"
        >
          Use this template
        </Link>
      );
    }
    if (cvs.length > 1) {
      return (
        <Menu
          align="left"
          triggerClass="cp-btn look-use"
          trigger={using ? 'Opening your CV…' : 'Use this template'}
        >
          <p className="cp-small px-3.5 pb-1 pt-2">For which CV?</p>
          {cvs.slice(0, 6).map((cv) => (
            <button key={cv.id} type="button" disabled={using} onClick={() => void useFor(id, cv.id)}>
              {cv.name}
            </button>
          ))}
        </Menu>
      );
    }
    return (
      <button
        type="button"
        className="cp-btn"
        data-kind="blue"
        disabled={using || creating}
        onClick={() => void (cvs[0] ? useFor(id, cvs[0].id) : createCv())}
      >
        {using || creating ? 'Opening your CV…' : cvs[0] ? 'Use this template' : 'Write a CV first'}
      </button>
    );
  };

  return (
    <>
      <PageTitle soft="Your words stay the same.">Pick a look.</PageTitle>
      <div className="cp-rise mt-10 flex flex-wrap items-center justify-between gap-[18px]" style={{ animationDelay: '.08s' }}>
        <Chips
          label="Filter templates"
          options={[
            ['all', `All ${VISIBLE_TEMPLATE_IDS.length}`],
            ['safe', `ATS-safe ${safeCount}`],
            ['art', `Design-first ${VISIBLE_TEMPLATE_IDS.length - safeCount}`],
          ]}
          value={filter}
          onChange={setFilter}
        />
        <ColourDots value={colour} onChange={setColour} />
      </div>
      <p className="cp-soft mt-3.5">{NOTES[filter]}</p>
      <TemplateGallery
        looks={looks}
        page={(look) => (
          <TemplateThumbnail
            templateId={look.id}
            accent={TEMPLATE_CONFIGS[look.id as TemplateId].templateAccent ?? colour}
            name={look.name}
            className="shadow-none"
          />
        )}
        actions={(look) => useButton(look.id)}
      />
    </>
  );
}

export default function CVTemplatesPage() {
  return (
    <Suspense fallback={<div className="cp-wait h-80" />}>
      <Templates />
    </Suspense>
  );
}
