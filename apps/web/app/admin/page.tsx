'use client';

import Link from '@/components/link';
import { useCallback, useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { adminApi, type AdminDashboardStats } from '@/lib/api';
import { ChatJourney } from '@/components/chat-journey';
import { LoadingBlock, PageHeader, ErrorState } from '@/components/ui/page';

type CountKey = 'openPromises' | 'peopleToFind' | 'pendingVerifications' | 'pendingProviderApplications' | 'openReports' | 'openDisputes';

const QUEUES: { key: CountKey; href: string; label: string }[] = [
  { key: 'openPromises', href: '/admin/promises', label: 'BII Promise: clients who need another provider' },
  { key: 'peopleToFind', href: '/admin/find-someone', label: 'Visitors waiting for us to find someone' },
  { key: 'openDisputes', href: '/admin/disputes', label: 'Disputes to resolve' },
  { key: 'openReports', href: '/admin/reports', label: 'Reports to check' },
  { key: 'pendingVerifications', href: '/admin/verifications', label: 'Verification documents to check' },
  { key: 'pendingProviderApplications', href: '/admin/provider-applications', label: 'Provider applications to decide' },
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


  return (
    <main className="page-workspace py-6 md:py-8">
      <PageHeader title="Overview" description="What needs a decision, then how the marketplace is doing." />

      {error && (
        <ErrorState className="mb-6" title={error} onRetry={load} />
      )}
      {!stats && !error && <LoadingBlock label="Loading…" />}

      {stats && (
        <div className="space-y-10">
          <section aria-labelledby="queue-heading">
            <h2 id="queue-heading" className="section-title">Needs your decision</h2>
            <ul className="surface-card mt-4 divide-y divide-ink-200 overflow-hidden">
              {QUEUES.map(({ key, href, label }) => (
                <li key={key}>
                  <Link href={href} className="flex min-h-14 items-center gap-4 px-5 py-3 hover:bg-ink-50">
                    <span className={`tabular w-10 shrink-0 font-display text-h2 ${(stats[key] ?? 0) > 0 ? 'text-ink-950' : 'text-ink-500'}`}>{stats[key] ?? 0}</span>
                    <span className={`min-w-0 flex-1 text-md ${(stats[key] ?? 0) > 0 ? 'font-semibold text-ink-950' : 'text-ink-600'}`}>{label}</span>
                    {(stats[key] ?? 0) > 0 && <span className="h-2.5 w-2.5 shrink-0 rotate-45 bg-sun" aria-hidden="true" />}
                    <ChevronRight className="h-5 w-5 shrink-0 text-ink-400" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <ChatJourney />

          <section aria-labelledby="market-heading">
            <div className="flex items-baseline justify-between gap-4">
              <h2 id="market-heading" className="section-title">Marketplace</h2>
              <Link href="/admin/business" className="btn-link">All results</Link>
            </div>
            <dl className="surface-card mt-3 grid grid-cols-2 gap-px overflow-hidden bg-ink-200 lg:grid-cols-4">
              {[
                { label: 'People with an account', value: stats.totalUsers, sub: `${stats.totalProviders} are providers` },
                { label: 'Verified providers', value: stats.verifiedProviders, sub: `of ${stats.totalProviders}` },
                { label: 'New requests', value: stats.newServiceRequestsLast7Days, sub: 'last 7 days' },
                { label: 'Active bookings', value: stats.activeBookings, sub: `${stats.completedBookings} completed` },
              ].map((item) => (
                <div key={item.label} className="flex flex-col bg-surface px-5 py-4">
                  <dt className="text-sm text-ink-600">{item.label}</dt>
                  <dd className="tabular mt-1 font-display text-h1 text-ink-950">{item.value}</dd>
                  <dd className="text-sm text-ink-600">{item.sub}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      )}
    </main>
  );
}
