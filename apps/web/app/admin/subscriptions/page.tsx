'use client';

import { useEffect, useState } from 'react';
import { CreditCard, Search } from 'lucide-react';
import { adminApi, type AdminSubscriptionsPage, type AdminSubscription, type ProviderType } from '@/lib/api';
import { StatusBadge } from '@/components/status-badge';
import { EmptyState, LoadingBlock, PageHeader, Panel, StatCard, ErrorState } from '@/components/ui/page';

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
        title="Subscriptions"
        description="Provider plans, renewals and payment problems."
      />

      {error && (
        <ErrorState className="mb-4" title={error} onRetry={() => setReloadKey((key) => key + 1)} />
      )}

      {data && !loading && (
        <div className="stat-strip">
          <StatCard label="Active" value={String(data.stats?.active ?? 0)} sub="Current subscriptions" tone="success" />
          <StatCard label="Past due" value={String(data.stats?.pastDue ?? 0)} sub="Needs attention" tone="warning" />
          <StatCard label="Expiring soon" value={String(data.stats?.expiringSoon ?? 0)} sub="Within 7 days" />
          <StatCard label="Billing issues" value={String(data.stats?.billingIssues ?? 0)} sub="Pending or failed payments" tone="warning" />
        </div>
      )}

      <Panel className="mb-5" bodyClassName="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(16rem,1fr)_12rem_14rem_auto]">
          <label className="relative block">
            <span className="sr-only">Search provider, owner, or email</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden="true" />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search provider, owner, or email"
              className="w-full !pl-10"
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
          <label className="flex min-h-11 items-center gap-2 whitespace-nowrap px-1 text-sm text-ink-700">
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
            <table className="table data-table">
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
                      <td className="is-primary">
                        <p className="font-semibold text-ink-900">{subscription.provider?.businessName ?? 'Unknown provider'}</p>
                        <p className="mt-0.5 text-sm text-ink-600">
                          {subscription.provider?.user?.firstName} {subscription.provider?.user?.lastName}
                          {subscription.provider?.user?.email ? ` · ${subscription.provider.user.email}` : ''}
                        </p>
                      </td>
                      <td data-label="Plan">
                        <p className="font-medium text-ink-800">{subscription.plan ? subscription.plan.name.charAt(0) + subscription.plan.name.slice(1).toLowerCase() : 'Unknown plan'}</p>
                        <p className="mt-0.5 text-sm text-ink-600">
                          {subscription.plan ? `${formatAmount(subscription.plan.price, subscription.plan.currency)} / ${subscription.plan.billingInterval.toLowerCase()}` : 'Plan unavailable'}
                        </p>
                      </td>
                      <td data-label="Status"><StatusBadge status={subscription.status} /></td>
                      <td data-label="Started" className="whitespace-nowrap text-sm text-ink-600">{new Date(subscription.startDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                      <td data-label="Renewal / end" className="whitespace-nowrap text-sm text-ink-600">
                        {subscription.renewalDate || subscription.endDate
                          ? new Date(subscription.renewalDate ?? subscription.endDate!).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
                          : '—'}
                      </td>
                      <td data-label="Latest payment">
                        {payment ? (
                          <>
                            <StatusBadge status={payment.paymentStatus} />
                            <p className="mt-1 text-sm text-ink-600">{formatAmount(payment.amount, payment.currency)}</p>
                          </>
                        ) : <span className="text-sm text-ink-500">No payments</span>}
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
              <span className="text-sm tabular text-ink-600">Page {page} of {totalPages}</span>
              <button type="button" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page >= totalPages} className="btn-secondary btn-sm">Next</button>
            </div>
          )}
        </Panel>
      )}
    </main>
  );
}