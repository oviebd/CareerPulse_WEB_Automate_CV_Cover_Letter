'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { getSession, signIn } from 'next-auth/react';
import { GoogleButton } from '@/components/auth/GoogleButton';
import {
  AUTH_GOOGLE_ENABLED,
  AUTH_MAGIC_LINK_ENABLED,
} from '@/lib/auth-client';
import { authErrorMessage } from '@/lib/auth-errors';
import { safeRedirectPath } from '@/lib/redirect';

export function LoginForm({
  returnTo,
  urlError,
}: {
  returnTo?: string;
  urlError?: string;
}) {
  const router = useRouter();
  const safeNext = safeRedirectPath(returnTo);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [byLink, setByLink] = useState(false);
  const [loading, setLoading] = useState(false);
  const [magicLoading, setMagicLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    urlError ? authErrorMessage(urlError) : null
  );
  const [magicSent, setMagicSent] = useState(false);

  const onEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const result = await signIn('credentials', {
      email: email.trim(),
      password,
      redirect: false,
    });
    setLoading(false);
    if (result?.error) {
      setError('That email and password don’t match. Please try again.');
      return;
    }
    await getSession();
    router.push(safeNext);
    router.refresh();
  };

  const onMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMagicSent(false);
    setMagicLoading(true);
    const result = await signIn('resend', {
      email: email.trim(),
      redirect: false,
      callbackUrl: safeNext,
    });
    setMagicLoading(false);
    if (result?.error) {
      setError('We couldn’t send the link. Please try again.');
      return;
    }
    setMagicSent(true);
  };

  if (magicSent) {
    return (
      <div className="door-box cp-rise" role="status">
        <h1>Check your email.</h1>
        <p className="cp-lead mb-7">We sent a sign-in link to {email.trim()}. It works once.</p>
        <button type="button" className="cp-btn" onClick={() => setMagicSent(false)}>
          Use another way
        </button>
      </div>
    );
  }

  const busy = loading || magicLoading;

  return (
    <div className="door-box cp-rise">
      <h1>Welcome back.</h1>
      <div className="door-form">
        {AUTH_GOOGLE_ENABLED ? <GoogleButton next={safeNext} disabled={busy} /> : null}
        <form onSubmit={byLink ? onMagicLink : onEmailSignIn}>
          <label>
            <span className="cp-label">Email</span>
            <input
              className="cp-field"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          {byLink ? null : (
            <label>
              <span className="cp-label">Password</span>
              <input
                className="cp-field"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
          )}
          {error ? (
            <p role="alert" className="cp-bad">
              {error}
            </p>
          ) : null}
          <button type="submit" className="cp-btn" data-kind="blue" data-full disabled={busy}>
            {busy ? 'One moment…' : byLink ? 'Email me a link' : 'Log in'}
          </button>
        </form>
        {AUTH_MAGIC_LINK_ENABLED ? (
          <button
            type="button"
            className="cp-quiet justify-center font-semibold"
            onClick={() => {
              setByLink((v) => !v);
              setError(null);
            }}
          >
            {byLink ? 'Use my password' : 'Email me a sign-in link instead'}
          </button>
        ) : null}
      </div>
      <p className="cp-soft mt-5">
        New here?{' '}
        <Link
          href={returnTo ? `/register?returnTo=${encodeURIComponent(returnTo)}` : '/register'}
          className="cp-link"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}
