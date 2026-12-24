'use client';

import { usePathname } from 'next/navigation';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { AppHeader } from '@/components/shared/AppHeader';
import { SubscriptionBanner } from '@/components/shared/SubscriptionBanner';
import { OnboardingGate } from '@/components/onboarding/OnboardingGate';
import { PageTransition } from '@/components/shared/PageTransition';
import { GoPremiumDialog } from '@/components/billing/GoPremiumDialog';
import '@/components/app/app.css';

/** Pages that draw their own full-width sections. */
const BARE = ['/dashboard'];
/** Editors use the whole window. */
const WIDE = /^\/cv\/(edit|job-specific\/[^/]+\/edit)/;

export default function DashboardGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <AuthGuard>
      <div className="cp-app">
        <SubscriptionBanner />
        <AppHeader />
        <GoPremiumDialog />
        <main
          className="cp-main"
          data-bare={BARE.includes(pathname) || undefined}
          data-wide={WIDE.test(pathname) || undefined}
        >
          <OnboardingGate>
            <PageTransition>{children}</PageTransition>
          </OnboardingGate>
        </main>
      </div>
    </AuthGuard>
  );
}
