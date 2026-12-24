import type { Metadata } from 'next';
import Link from 'next/link';
import { BrandMark } from '@/components/shared/AppHeader';
import '@/components/app/app.css';
import '@/components/marketing/site.css';

export const metadata: Metadata = {
  title: 'CareerPulse',
  description: 'Sign in to manage your CVs, cover letters and interviews',
};

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="cp-app door">
      <header>
        <Link href="/" className="cp-brand">
          <BrandMark />
          CareerPulse
        </Link>
      </header>
      <main>{children}</main>
    </div>
  );
}
