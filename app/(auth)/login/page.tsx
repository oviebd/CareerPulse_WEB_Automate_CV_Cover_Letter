import type { Metadata } from 'next';
import { RedirectIfAuthenticated } from '@/components/auth/RedirectIfAuthenticated';
import { LoginForm } from './login-form';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Log in · CareerPulse' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const returnTo = typeof params.returnTo === 'string' ? params.returnTo : undefined;
  const error = typeof params.error === 'string' ? params.error : undefined;

  return (
    <>
      <RedirectIfAuthenticated returnTo={returnTo} />
      <LoginForm returnTo={returnTo} urlError={error} />
    </>
  );
}
