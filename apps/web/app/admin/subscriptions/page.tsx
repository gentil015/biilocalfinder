'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, CreditCard, Search } from 'lucide-react';
import { adminApi, type AdminSubscriptionsPage, type AdminSubscription, type ProviderType } from '@/lib/api';
import { StatusBadge } from '@/components/status-badge';
import { EmptyState, LoadingBlock, PageHeader, Panel, StatCard } from '@/components/ui/page';

const PAGE_SIZE = 20;
const STATUSES: { label: string; value: AdminSubscription['status'] | '' }[] = [
  { label: 'All statuses', value: '' },
  { label: 'Active', value: 'ACTIVE' },
  { label: 'Past due', value: 'PAST_DUE' },
  { label: 'Trialing', value: 'TRIALING' },
  { label: 'Expired', value: 'EXPIRED' },
  { label: 'Cancelled', value: 'CANCELLED' },
];

const PROVIDER_TYPES: { label: string; value: ProviderType | '' }[] = [
  { label: 'All workspace types', value: '' },
  { label: 'Individual', value: 'INDIVIDUAL' },
  { label: 'Team', value: 'TEAM' },
  { label: 'Business', value: 'BUSINESS' },
  { label: 'Agency', value: 'AGENCY' },
];

function formatAmount(amount: string | number, currency: string) {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(Number(amount));
}

export default function AdminSubscriptionsPage() {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<AdminSubscription['status'] | ''>('');
  const [providerType, setProviderType] = useState<ProviderType | ''>('');
  const [billingIssues, setBillingIssues] = useState(false);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AdminSubscriptionsPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setPage(1);
      setSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    adminApi
      .subscriptions({ search, status: status || undefined, providerType: providerType || undefined, billingIssues: billingIssues || undefined, page })
      .then((result) => {
        if (!cancelled) setData({ ...result, items: Array.isArray(result?.items) ? result.items : [] });
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load subscriptions');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [search, status, providerType, billingIssues, page, reloadKey]);

  const items = data?.items ?? [];
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <main className="page-workspace py-6 md:py-8">
      <PageHeader
        eyebrow="Admin · Billing"
        title="Subscriptions"
        description="Monitor provider plans, renewals, expirations, and payment issues."
      />

      {error && (
        <div className="alert alert-error mb-4" role="alert">
          <span className="flex-1">{error}</span>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="btn-secondary btn-sm shrink-0"
          >
            Try again
          </button>
        </div>
      )}

      {data && !loading && (
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard icon={CreditCard} label="Active" value={String(data.stats?.active ?? 0)} sub="Current subscriptions" tone="success" />
          <StatCard icon={AlertCircle} label="Past due" value={String(data.stats?.pastDue ?? 0)} sub="Needs attention" tone="warning" />
          <StatCard label="Expiring soon" value={String(data.stats?.expiringSoon ?? 0)} sub="Within 7 days" />
          <StatCard label="Billing issues" value={String(data.stats?.billingIssues ?? 0)} sub="Pending or failed payments" tone="warning" />
        </div>
      )}

      <Panel className="mb-5" bodyClassName="p-4">
        <div className="grid gap-3 md:grid-cols-[minmax(16rem,1fr)_12rem_14rem_auto]">
          <label className="relative block">
            <span className="sr-only">Search provider, owner, or email</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden="true" />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search provider, owner, or email"
              className="w-full pl-9"
            />
          </label>
          <label>
            <span className="sr-only">Filter by subscription status</span>
            <select value={status} onChange={(event) => { setPage(1); setStatus(event.target.value as AdminSubscription['status'] | ''); }} className="w-full">
              {STATUSES.map((option) => <option key={option.value || 'all'} value={option.value}>{option.label}</option>)}
            </select>
          </label>
          <label>
            <span className="sr-only">Filter by workspace type</span>
            <select value={providerType} onChange={(event) => { setPage(1); setProviderType(event.target.value as ProviderType | ''); }} className="w-full">
              {PROVIDER_TYPES.map((option) => <option key={option.value || 'all'} value={option.value}>{option.label}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 whitespace-nowrap px-1 text-sm text-ink-700">
            <input type="checkbox" checked={billingIssues} onChange={(event) => { setPage(1); setBillingIssues(event.target.checked); }} />
            Billing issues
          </label>
        </div>
      </Panel>

      {loading && <LoadingBlock label="Loading subscriptions…" />}
      {!loading && items.length === 0 && (
        <EmptyState icon={CreditCard} title="No subscriptions found" body="Try changing the search or filters." />
      )}
      {!loading && items.length > 0 && (
        <Panel title={`${(data?.total ?? items.length).toLocaleString()} subscriptions`} description={`Page ${page} of ${totalPages}`} bodyClassName="p-0">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Provider</th>
                  <th scope="col">Plan</th>
                  <th scope="col">Status</th>
                  <th scope="col">Started</th>
                  <th scope="col">Renewal / end</th>
                  <th scope="col">Latest payment</th>
                </tr>
              </thead>
              <tbody>
                {items.map((subscription) => {
                  const payment = subscription.transactions?.[0];
                  return (
                    <tr key={subscription.id}>
                      <td>
                        <p className="font-semibold text-ink-900">{subscription.provider?.businessName ?? 'Unknown provider'}</p>
                        <p className="mt-0.5 text-xs text-ink-500">
                          {subscription.provider?.user?.firstName} {subscription.provider?.user?.lastName}
                          {subscription.provider?.user?.email ? ` · ${subscription.provider.user.email}` : ''}
                        </p>
                      </td>
                      <td>
                        <p className="font-medium text-ink-800">{subscription.plan?.name ?? 'Unknown plan'}</p>
                        <p className="mt-0.5 text-xs text-ink-500">
                          {subscription.plan ? `${formatAmount(subscription.plan.price, subscription.plan.currency)} / ${subscription.plan.billingInterval.toLowerCase()}` : 'Plan unavailable'}
                        </p>
                      </td>
                      <td><StatusBadge status={subscription.status} /></td>
                      <td className="whitespace-nowrap text-sm text-ink-500">{new Date(subscription.startDate).toLocaleDateString()}</td>
                      <td className="whitespace-nowrap text-sm text-ink-500">
                        {subscription.renewalDate || subscription.endDate
                          ? new Date(subscription.renewalDate ?? subscription.endDate!).toLocaleDateString()
                          : '—'}
                      </td>
                      <td>
                        {payment ? (
                          <>
                            <StatusBadge status={payment.paymentStatus} />
                            <p className="mt-1 text-xs text-ink-500">{formatAmount(payment.amount, payment.currency)}</p>
                          </>
                        ) : <span className="text-sm text-ink-400">No payments</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-ink-200 px-4 py-3">
              <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1} className="btn-secondary btn-sm">Previous</button>
              <span className="text-sm tabular text-ink-500">Page {page} of {totalPages}</span>
              <button type="button" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page >= totalPages} className="btn-secondary btn-sm">Next</button>
            </div>
          )}
        </Panel>
      )}
    </main>
  );
}