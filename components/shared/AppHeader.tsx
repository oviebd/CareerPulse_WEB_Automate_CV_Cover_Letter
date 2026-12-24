'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PremiumLabel } from '@/components/shared/PremiumLabel';
import { ProfileMenu } from '@/components/shared/ProfileMenu';
import { useCredits } from '@/hooks/useCredits';
import { useSubscription } from '@/hooks/useSubscription';
import { formatCredits } from '@/lib/credits/calculator';
import { useAuthStore } from '@/stores/useAuthStore';

const NAV = [
  {
    href: '/dashboard',
    label: 'Home',
    short: 'Home',
    paths: ['/dashboard', '/tracker', '/applications'],
  },
  {
    href: '/documents',
    label: 'Documents',
    short: 'Documents',
    paths: ['/documents', '/cv', '/cover-letters'],
  },
  { href: '/interview', label: 'Interview prep', short: 'Interview', paths: ['/interview'] },
] as const;

/** Screens with their own bar at the bottom of a phone. */
const OWN_BOTTOM_BAR = /^\/(cv\/(edit|job-specific\/[^/]+\/edit)|interview\/[^/]+\/(session|quiz)\/)/;

/** The form view of the CV editor has its own bar that stays at the top. */
const OWN_TOP_BAR = /^\/cv\/(edit|job-specific\/[^/]+\/edit)/;

const isUnder = (pathname: string, paths: readonly string[]) =>
  paths.some((p) => pathname === p || pathname.startsWith(`${p}/`));

export function BrandMark() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect width="24" height="24" rx="7" fill="#2563EB" />
      <path
        d="M5 12.6h3.1l2-5 3.4 9 2-4h3.5"
        stroke="#fff"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The bar at the top of every signed-in page, and the tabs at the bottom of a phone. */
export function AppHeader() {
  const pathname = usePathname();
  const profile = useAuthStore((s) => s.profile);
  const { tier } = useSubscription();
  const { data: credits } = useCredits();

  const nav = NAV.filter(({ href }) => {
    if (href === '/documents') return profile?.can_create_documents !== false;
    if (href === '/interview') return profile?.can_use_interview_prep !== false;
    return true;
  });

  return (
    <>
      <header className="cp-header" data-scrolls={OWN_TOP_BAR.test(pathname) || undefined}>
        <div className="cp-header-in">
          <Link href="/dashboard" className="cp-brand">
            <BrandMark />
            CareerPulse
          </Link>
          <nav className="cp-links" aria-label="Main">
            {nav.map(({ href, label, paths }) => (
              <Link key={href} href={href} aria-current={isUnder(pathname, paths) ? 'page' : undefined}>
                {label}
                {href === '/interview' && tier === 'free' ? <PremiumLabel /> : null}
              </Link>
            ))}
          </nav>
          <div className="cp-side-tools">
            {credits ? (
              <Link href="/settings/credits" className="cp-credits">
                {formatCredits(credits.balance)} credits
              </Link>
            ) : null}
            <ProfileMenu />
          </div>
        </div>
      </header>

      {OWN_BOTTOM_BAR.test(pathname) ? null : (
        <nav className="cp-tabs" aria-label="Main">
          {nav.map(({ href, short, paths }) => (
            <Link key={href} href={href} aria-current={isUnder(pathname, paths) ? 'page' : undefined}>
              {short}
            </Link>
          ))}
        </nav>
      )}
    </>
  );
}
