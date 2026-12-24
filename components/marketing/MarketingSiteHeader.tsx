'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BrandMark } from '@/components/shared/AppHeader';
import { useAuthStore } from '@/stores/useAuthStore';

export function MarketingSiteHeader() {
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const initialized = useAuthStore((s) => s.initialized);

  return (
    <header className="site-header">
      <div className="site-header-in">
        <Link href="/" className="cp-brand">
          <BrandMark />
          CareerPulse
        </Link>
        <div className="site-header-end">
          <nav aria-label="Main">
            <Link href="/#features" className="site-link" data-strong={pathname === '/' || undefined}>
              Features
            </Link>
            <Link href="/pricing" className="site-link" aria-current={pathname === '/pricing' ? 'page' : undefined}>
              Pricing
            </Link>
          </nav>
          {initialized && user ? (
            <Link href="/dashboard" className="cp-btn" data-kind="dark" data-size="small">
              Open CareerPulse
            </Link>
          ) : (
            <>
              <Link href="/login" className="site-link" data-strong>
                Log in
              </Link>
              <Link href="/register" className="cp-btn" data-kind="dark" data-size="small">
                Start free
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
