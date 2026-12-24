'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PageTitle } from '@/components/app/parts';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { AppHeader } from '@/components/shared/AppHeader';
import '@/components/app/app.css';

const PAGES = [
  ['/admin', 'Overview', 'How things are going.'],
  ['/admin/users', 'Users', 'Everyone with an account.'],
  ['/admin/promo-codes', 'Promo codes', 'Codes that give credits or Premium.'],
  ['/admin/credits', 'Credits', 'What the AI costs people.'],
  ['/admin/plans', 'Plans', 'What people can buy.'],
  ['/admin/ai-usage', 'AI use', 'The latest requests.'],
] as const;

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const current = PAGES.find(([href]) => pathname === href || (href !== '/admin' && pathname.startsWith(`${href}/`)));
  return (
    <AuthGuard>
      <div className="cp-app">
        <AppHeader />
        <main className="cp-main">
          <PageTitle soft={current?.[2]}>Admin.</PageTitle>
          <nav className="cp-chips mt-7" aria-label="Admin">
            {PAGES.map(([href, name]) => (
              <Link key={href} href={href} className="cp-chip" aria-current={href === current?.[0] ? 'page' : undefined}>
                {name}
              </Link>
            ))}
          </nav>
          <div className="mt-8">{children}</div>
        </main>
      </div>
    </AuthGuard>
  );
}
