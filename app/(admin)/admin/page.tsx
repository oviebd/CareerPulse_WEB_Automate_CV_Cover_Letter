'use client';

import { useQuery } from '@tanstack/react-query';
import { StatTile } from '@/components/admin/parts';
import { apiFetch } from '@/lib/api-fetch';
import { plainCredits } from '@/lib/plain-usage';

type DashboardStats = {
  total_users: number;
  free_users: number;
  premium_users: number;
  total_ai_requests: number;
  total_credits_consumed: number;
};

export default function AdminOverviewPage() {
  const { data, isError } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => apiFetch<DashboardStats>('/api/admin/dashboard'),
  });

  if (isError) return <p className="cp-problem">We couldn’t load the figures. Reload the page to try again.</p>;
  if (!data) return <div className="cp-wait h-40" role="status" aria-label="Loading" />;
  return (
    <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr))]">
      <StatTile label="Total users" value={plainCredits(data.total_users)} tone="dark" />
      <StatTile label="Free" value={plainCredits(data.free_users)} />
      <StatTile label="Premium" value={plainCredits(data.premium_users)} tone="azure" />
      <StatTile label="AI requests" value={plainCredits(data.total_ai_requests)} />
      <StatTile label="Credits used" value={plainCredits(data.total_credits_consumed)} />
    </div>
  );
}
