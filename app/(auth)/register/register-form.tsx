'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { getSession, signIn } from 'next-auth/react';
import { GoogleButton } from '@/components/auth/GoogleButton';
import { AUTH_GOOGLE_ENABLED } from '@/lib/auth-client';
import { authErrorMessage } from '@/lib/auth-errors';
import { safeRedirectPath } from '@/lib/redirect';

export function RegisterForm({ returnTo }: { returnTo?: string }) {
  const router = useRouter();
  const safeNext = returnTo ? safeRedirectPath(returnTo) : '/welcome';

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const reg = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: email.trim(),
        password,
        fullName: fullName.trim() || undefined,
      }),
    });
    const regJson = (await reg.json()) as { error?: string };
    if (!reg.ok) {
      setLoading(false);
      setError(authErrorMessage(regJson.error) ?? 'We couldn’t create your account. Please try again.');
      return;
    }
    const result = await signIn('credentials', {
      email: email.trim(),
      password,
      redirect: false,
    });
    setLoading(false);
    if (result?.error) {
      setError('Your account is ready, but we couldn’t sign you in. Please log in.');
      return;
    }
    await getSession();
    router.push(safeNext);
    router.refresh();
  };

  const longEnough = password.length >= 8;

  return (
    <div className="door-box cp-rise">
      <h1>
        Let’s get you
        <span>that interview.</span>
      </h1>
      <div className="door-form">
        {AUTH_GOOGLE_ENABLED ? <GoogleButton next={safeNext} disabled={loading} /> : null}
        <form onSubmit={onRegister}>
          <label>
            <span className="cp-label">Your name</span>
            <input
              className="cp-field"
              name="fullName"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </label>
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
          <label>
            <span className="cp-label">Password</span>
            <input
              className="cp-field"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              aria-describedby="password-hint"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <span id="password-hint" className={`cp-small mt-1.5 block pl-1 ${longEnough ? '!text-[var(--cp-good)]' : ''}`}>
              {longEnough ? 'Good password length' : 'At least 8 characters'}
            </span>
          </label>
          {error ? (
            <p role="alert" className="cp-bad">
              {error}
            </p>
          ) : null}
          <button type="submit" className="cp-btn" data-kind="blue" data-full disabled={loading}>
            {loading ? 'Creating your account…' : 'Create my account'}
          </button>
        </form>
      </div>
      <p className="cp-soft mt-5">
        Have an account?{' '}
        <Link
          href={returnTo ? `/login?returnTo=${encodeURIComponent(returnTo)}` : '/login'}
          className="cp-link"
        >
          Log in
        </Link>
      </p>
    </div>
  );
}
