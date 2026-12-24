'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PageTitle } from '@/components/app/parts';

const PAGES = [
  ['/settings/account', 'Account', 'Your account.'],
  ['/settings/billing', 'Plan', 'Your plan.'],
  ['/settings/credits', 'Credits', 'Your credits.'],
] as const;

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="mx-auto max-w-[796px]">
      <PageTitle soft={PAGES.find(([href]) => href === pathname)?.[2]}>Settings.</PageTitle>
      <nav className="cp-seg mt-9 !flex [&>a]:flex-1" aria-label="Settings">
        {PAGES.map(([href, name]) => (
          <Link key={href} href={href} aria-current={href === pathname ? 'page' : undefined}>
            {name}
          </Link>
        ))}
      </nav>
      <div className="mt-6 flex flex-col gap-5">{children}</div>
    </div>
  );
}
