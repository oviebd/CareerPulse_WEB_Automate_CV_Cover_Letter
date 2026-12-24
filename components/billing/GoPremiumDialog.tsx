'use client';

import { Modal } from '@/components/ui/modal';
import { UpgradePlans } from '@/components/billing/UpgradePlans';
import { useUIStore, type GoPremiumFeature } from '@/stores/useUIStore';

const COPY: Record<GoPremiumFeature, { title: string; body: string }> = {
  interview: {
    title: 'Interview prep is part of Premium',
    body: 'Practise the questions you’re likely to be asked, and see how ready you are.',
  },
  export: {
    title: 'Downloads are part of Premium',
    body: 'Save your CV and letters as PDF or Word files, ready to send.',
  },
  template: {
    title: 'This template is part of Premium',
    body: 'Use every look for your CVs and letters.',
  },
  docx: {
    title: 'Word files are part of Premium',
    body: 'Download a version you can edit in Word or Google Docs.',
  },
};

export function GoPremiumDialog() {
  const goPremiumFeature = useUIStore((s) => s.goPremiumFeature);
  const closeGoPremium = useUIStore((s) => s.closeGoPremium);
  const isOpen = goPremiumFeature !== null;
  const copy = goPremiumFeature ? COPY[goPremiumFeature] : COPY.export;

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeGoPremium}
      title={copy.title}
    >
      <p className="cp-soft mb-6">{copy.body}</p>
      <UpgradePlans allowCheckout />
    </Modal>
  );
}
