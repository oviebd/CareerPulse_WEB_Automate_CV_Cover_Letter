import type { Metadata } from 'next';
import { RedirectIfAuthenticated } from '@/components/auth/RedirectIfAuthenticated';
import { RegisterForm } from './register-form';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Create an account · CareerPulse' };

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const returnTo = typeof params.returnTo === 'string' ? params.returnTo : undefined;

  return (
    <>
      <RedirectIfAuthenticated returnTo={returnTo} fallbackPath="/welcome" />
      <RegisterForm returnTo={returnTo} />
    </>
  );
}
