'use client';

import Link from 'next/link';
import { useThemeStore } from '@/stores/useThemeStore';

export function SiteFooter() {
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);

  return (
    <footer className="site-footer">
      <span>CareerPulse</span>
      <nav aria-label="Footer">
        <Link href="/pricing" className="site-link">
          Pricing
        </Link>
        <Link href="/blog" className="site-link">
          Blog
        </Link>
        <Link href="/login" className="site-link">
          Log in
        </Link>
        <Link href="/register" className="site-link">
          Sign up free
        </Link>
        <button type="button" className="site-link" onClick={toggleTheme} suppressHydrationWarning>
          {theme === 'dark' ? 'Use light colours' : 'Use dark colours'}
        </button>
      </nav>
    </footer>
  );
}
