'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { AiUsageDebugButton } from '@/components/debug/AiUsageDebugButton';
import { useCredits } from '@/hooks/useCredits';
import { useSubscription } from '@/hooks/useSubscription';
import { isAiUsageNavVisible } from '@/lib/ai/show-usage-client';
import { formatCredits } from '@/lib/credits/calculator';
import { signOutAndGoHome } from '@/lib/sign-out-client';
import { useAuthStore } from '@/stores/useAuthStore';
import { useThemeStore } from '@/stores/useThemeStore';

function initials(name: string | null | undefined, email: string | undefined) {
  if (name?.trim()) {
    const parts = name.trim().split(/\s+/);
    return (parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '');
  }
  return (email?.[0] ?? 'U').toUpperCase();
}

export function ProfileMenu() {
  const pathname = usePathname();
  const profile = useAuthStore((s) => s.profile);
  const user = useAuthStore((s) => s.user);
  const { tier } = useSubscription();
  const { data: credits } = useCredits();
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Element;
      // The AI usage window belongs to this menu, but sits elsewhere in the page.
      if (!wrapRef.current?.contains(target) && !target.closest('[role="dialog"]')) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const email = profile?.email ?? '';

  return (
    <div ref={wrapRef} className="cp-account">
      <button
        ref={buttonRef}
        type="button"
        className="cp-avatar"
        aria-label="Your account"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {profile?.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={profile.avatar_url} alt="" />
        ) : (
          initials(profile?.full_name, email)
        )}
      </button>

      {open ? (
        <div className="cp-account-menu">
          <div className="cp-account-who">
            <p>{profile?.full_name?.trim() || 'Your account'}</p>
            {email ? <p>{email}</p> : null}
          </div>
          <Link href="/settings">Settings</Link>
          <Link href="/settings/billing">
            Plan and billing
            <span>{tier === 'free' ? 'Free' : 'Premium'}</span>
          </Link>
          <Link href="/settings/credits">
            Credits
            <span>{credits ? formatCredits(credits.balance) : '…'}</span>
          </Link>
          <Link href="/cv/templates">Templates</Link>
          <button type="button" role="switch" aria-checked={theme === 'dark'} onClick={toggleTheme}>
            Dark mode
            <span aria-hidden>{theme === 'dark' ? 'On' : 'Off'}</span>
          </button>
          {user?.role === 'super_admin' ? <Link href="/admin">Admin</Link> : null}
          {isAiUsageNavVisible(user?.role) ? <AiUsageDebugButton /> : null}
          <button
            type="button"
            disabled={signingOut}
            onClick={() => {
              setSigningOut(true);
              signOutAndGoHome();
            }}
          >
            {signingOut ? 'Logging out…' : 'Log out'}
          </button>
        </div>
      ) : null}
    </div>
  );
}
