'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from '@/components/link';
import { ChevronRight, Search } from 'lucide-react';
import { businessApi, type Customer } from '@/lib/business-api';
import { formatCurrency } from '@/lib/format';
import { useI18n } from '@/components/locale-provider';
import { FeatureGate, useBusinessRules } from '@/components/business/use-business';
import { Avatar } from '@/components/ui/avatar';
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from '@/components/ui/page';

export default function CustomersPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = use(params);
  const rules = useBusinessRules(workspaceId);
  return (
    <main className="page-narrow space-y-5 py-6 md:py-8">
      <PageHeader title="Customers" description="Everyone who booked you here. Keep private notes and find past jobs fast." />
      <FeatureGate workspaceId={workspaceId} rules={rules} feature="customers" about="See everyone who booked you, their past jobs and what they spent, and keep private notes only your team can read.">
        <CustomerList workspaceId={workspaceId} />
      </FeatureGate>
    </main>
  );
}

function CustomerList({ workspaceId }: { workspaceId: string }) {
  const { translateMessage: tr, formats } = useI18n();
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<Customer[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setApplied(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const result = await businessApi.customers(workspaceId, applied, page);
      setItems(result.items);
      setHasMore(result.hasMore);
    } catch {
      setFailed(true);
    }
  }, [workspaceId, applied, page]);
  useEffect(() => void load(), [load]);

  return (
    <>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" aria-hidden="true" />
        <input type="search" aria-label={tr('Search by name')} placeholder={tr('Search by name')} value={search} onChange={(e) => setSearch(e.target.value)} className="!pl-10" />
      </div>
      {failed ? (
        <ErrorState title="We could not load your customers." onRetry={() => void load()} />
      ) : !items ? (
        <LoadingBlock />
      ) : items.length === 0 ? (
        applied ? <EmptyState title="Nobody with that name" body="Check the spelling or search for another name." /> : <EmptyState title="No customers yet" body="A client appears here after their first booking with you." />
      ) : (
        <ul className="surface-card divide-y divide-ink-200">
          {items.map((customer) => (
            <li key={customer.clientId}>
              <Link href={`/dashboard/${workspaceId}/customers/${customer.clientId}`} className="flex items-center gap-4 p-4 hover:bg-ink-50">
                <Avatar name={customer.name} src={customer.avatarUrl} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-ink-950">{customer.name}</span>
                  <span className="block text-sm text-ink-600">
                    {tr('Finished jobs')}: {customer.finished}, {tr('last booking')} {formats.date(customer.lastBookedAt)}
                  </span>
                </span>
                {customer.totalRwf > 0 && <span className="tabular hidden font-semibold text-ink-900 sm:block">{formatCurrency(customer.totalRwf, 'RWF')}</span>}
                <ChevronRight className="h-5 w-5 shrink-0 text-ink-400" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {(page > 1 || hasMore) && (
        <div className="flex justify-between">
          <button type="button" className="btn-secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>{tr('Previous')}</button>
          <button type="button" className="btn-secondary" disabled={!hasMore} onClick={() => setPage(page + 1)}>{tr('Next')}</button>
        </div>
      )}
    </>
  );
}
