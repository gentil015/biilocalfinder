'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ChevronRight, Flag, Scale, ShieldCheck, UserCog, type LucideIcon } from 'lucide-react';
import { adminApi, type AdminDashboardStats } from '@/lib/api';
import { LoadingBlock, PageHeader, StatCard } from '@/components/ui/page';

type CountKey = 'pendingVerifications' | 'pendingProviderApplications' | 'openReports' | 'openDisputes';

const QUEUES: { key: CountKey; href: string; label: string; icon: LucideIcon }[] = [
  { key: 'openDisputes', href: '/admin/disputes', label: 'Disputes to resolve', icon: Scale },
  { key: 'openReports', href: '/admin/reports', label: 'Reports to check', icon: Flag },
  { key: 'pendingVerifications', href: '/admin/verifications', label: 'Verification documents to check', icon: ShieldCheck },
  { key: 'pendingProviderApplications', href: '/admin/provider-applications', label: 'Provider applications to decide', icon: UserCog },
];

export default function AdminHomePage() {
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    adminApi
      .dashboard()
      .then(setStats)
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load the dashboard'));
  }, []);
  useEffect(() => load(), [load]);

  const waiting = QUEUES.filter((queue) => (stats?.[queue.key] ?? 0) > 0);

  return (
    <main className="page-workspace py-6 md:py-8">
      <PageHeader title="Overview" description="What needs a decision, then how the marketplace is doing." />

      {error && (
        <div className="alert alert-error mb-6" role="alert">
          <span className="flex-1">{error}</span>
          <button type="button" className="btn-secondary btn-sm" onClick={load}>Try again</button>
        </div>
      )}
      {!stats && !error && <LoadingBlock label="Loading…" />}

      {stats && (
        <>
          <h2 className="card-title mb-3">Needs your decision</h2>
          {waiting.length === 0 ? (
            <div className="flex items-center gap-3 rounded-2xl bg-home-mist p-5 text-sm text-ink-700">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-success-600" aria-hidden="true" />
              Nothing is waiting for you.
            </div>
          ) : (
            <ul className="surface-card divide-y divide-ink-100">
              {waiting.map(({ key, href, label, icon: Icon }) => (
                <li key={key}>
                  <Link href={href} className="flex items-center gap-3.5 p-4 transition hover:bg-ink-50">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-warning-50 text-warning-700">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1 text-sm font-bold text-ink-950">{label}</span>
                    <span className="font-display text-lg font-bold tabular text-ink-950">{stats[key]}</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-ink-400" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <div className="mb-3 mt-8 flex items-baseline justify-between gap-4">
            <h2 className="card-title">Marketplace</h2>
            <Link href="/admin/business" className="text-link text-sm font-semibold">All results</Link>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Users" value={String(stats.totalUsers)} sub={`${stats.totalProviders} are providers`} />
            <StatCard label="Verified providers" value={String(stats.verifiedProviders)} sub={`of ${stats.totalProviders}`} />
            <StatCard label="New requests" value={String(stats.newServiceRequestsLast7Days)} sub="last 7 days" />
            <StatCard label="Active bookings" value={String(stats.activeBookings)} sub={`${stats.completedBookings} completed`} />
          </div>
        </>
      )}
    </main>
  );
}
