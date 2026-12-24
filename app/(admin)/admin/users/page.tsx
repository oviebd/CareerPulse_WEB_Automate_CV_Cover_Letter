'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { DataTable } from '@/components/admin/parts';
import { apiFetch } from '@/lib/api-fetch';
import { longDate, plainCredits } from '@/lib/plain-usage';

type AdminUser = {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  is_active: boolean;
  subscription_tier: string;
  balance: number;
  created_at: string;
};

export default function AdminUsersPage() {
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const id = setTimeout(() => setSearch(typed.trim()), 300);
    return () => clearTimeout(id);
  }, [typed]);

  const { data, isError } = useQuery({
    queryKey: ['admin-users', search],
    queryFn: () => apiFetch<{ users: AdminUser[] }>(`/api/admin/users${search ? `?${new URLSearchParams({ search })}` : ''}`),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <input
        type="search"
        className="cp-field mb-7 max-w-[420px]"
        aria-label="Search users by email"
        placeholder="Search by email"
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
      />
      <DataTable
        label="Users"
        rows={data?.users}
        failed={isError}
        empty="No one matches that email."
        columns={[
          {
            name: 'User',
            show: (u) => (
              <>
                {u.email}
                {u.full_name ? <span className="cp-small block font-normal">{u.full_name}</span> : null}
              </>
            ),
          },
          { name: 'Plan', show: (u) => (u.subscription_tier === 'pro' ? 'Premium' : 'Free') },
          {
            name: 'Account',
            show: (u) =>
              u.is_active === false ? <span className="cp-bad">Suspended</span> : u.role === 'super_admin' ? 'Admin' : 'Active',
          },
          { name: 'Credits', show: (u) => plainCredits(u.balance) },
          { name: 'Joined', show: (u) => longDate(u.created_at) },
          {
            name: '',
            show: (u) => (
              <Link href={`/admin/users/${u.id}`} className="cp-btn" data-size="small" aria-label={`Manage ${u.email}`}>
                Manage
              </Link>
            ),
          },
        ]}
      />
    </>
  );
}
