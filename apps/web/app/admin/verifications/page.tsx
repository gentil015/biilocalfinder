'use client';

import { useEffect, useState } from 'react';
import Link from '@/components/link';
import { FileStack, ArrowRight } from 'lucide-react';
import { adminVerificationApi } from '@/lib/api';
import { StatusBadge } from '@/components/status-badge';
import { PageHeader, Panel, StatCard, EmptyState, LoadingBlock, ErrorState } from '@/components/ui/page';

const STATUSES = ['PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED', 'EXPIRED'];

const TYPE_LABEL: Record<string, string> = {
  IDENTITY: 'Identity',
  BUSINESS: 'Business',
  SERVICE: 'Service',
  LICENCE: 'Permit',
};

function statusLabel(status: string) {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

export default function AdminVerificationsPage() {
  const [status, setStatus] = useState('PENDING');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    setLoadError(false);
    adminVerificationApi
      .queue({ status })
      .then(setData)
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, [status, reloadKey]);

  const items: any[] = data?.items ?? [];
  const countOf = (type: string) => items.filter((i) => i.type === type).length;

  return (
    <main className="page-workspace py-6 md:py-8">
      <PageHeader
        title="Verification queue"
        description="Documents providers sent. Oldest first."
      />

      <div className="tabs mb-5" role="group" aria-label="Filter queue by status">
        {STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatus(s)}
            aria-pressed={status === s}
            className="tab"
          >
            {statusLabel(s)}
          </button>
        ))}
      </div>


      {loading && <LoadingBlock label="Loading the queue…" />}

      {!loading && loadError && (
        <ErrorState title="Could not load the verification queue. Check your connection and try again." onRetry={() => setReloadKey((key) => key + 1)} />
      )}

      {!loading && !loadError && items.length === 0 && (
        <EmptyState
          icon={FileStack}
          title={`Nothing ${statusLabel(status).toLowerCase()}`}
          body="No providers are waiting on a decision in this state. Try another status above."
        />
      )}

      {!loading && items.length > 0 && (
        <>
          <div className="space-y-3 md:hidden">
            {items.map((r: any) => (
              <Link
                key={r.id}
                href={`/admin/verifications/${r.id}`}
                className="surface-card-interactive block p-4"
                aria-label={`Review ${r.provider.businessName}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink-950">{r.provider.businessName}</p>
                    <p className="mt-0.5 truncate text-sm text-ink-600">
                      {r.provider.user?.firstName} {r.provider.user?.lastName}
                    </p>
                  </div>
                  <StatusBadge status={r.status} />
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-ink-600">
                  <span className="chip px-2 py-0.5 text-xs font-semibold">
                    {TYPE_LABEL[r.type] ?? r.type}
                  </span>
                  <span className="tabular">{new Date(r.submittedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                  <span className="tabular">
                    {r.documents.length} {r.documents.length === 1 ? 'document' : 'documents'}
                  </span>
                  <span className="ml-auto inline-flex items-center gap-1 font-semibold text-brand-700">
                    Review
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
          </div>

          <Panel bodyClassName="p-0" className="hidden md:block">
            <div className="table-wrap">
              <table className="table data-table">
                <thead>
                  <tr>
                    <th scope="col">Provider</th>
                    <th scope="col" className="w-28">
                      Type
                    </th>
                    <th scope="col" className="w-32">
                      Submitted
                    </th>
                    <th scope="col" className="w-24 text-right">
                      Documents
                    </th>
                    <th scope="col" className="w-28">
                      Status
                    </th>
                    <th scope="col" className="w-28 text-right">
                      <span className="sr-only">Review</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((r: any) => (
                    <tr key={r.id}>
                      <td className="max-w-[20rem] is-primary">
                        <Link href={`/admin/verifications/${r.id}`} className="group block min-w-0">
                          <p className="truncate text-sm font-semibold text-ink-950 group-hover:text-brand-700">
                            {r.provider.businessName}
                          </p>
                          <p className="mt-0.5 truncate text-sm text-ink-600">
                            {r.provider.user?.firstName} {r.provider.user?.lastName}
                          </p>
                        </Link>
                      </td>
                      <td data-label="Type">
                        <span className="chip px-2 py-0.5 text-xs font-semibold">
                          {TYPE_LABEL[r.type] ?? r.type}
                        </span>
                      </td>
                      <td data-label="Submitted" className="whitespace-nowrap tabular text-sm text-ink-600">
                        {new Date(r.submittedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </td>
                      <td data-label="Documents" className="text-right tabular text-sm font-semibold text-ink-900">
                        {r.documents.length}
                      </td>
                      <td data-label="Status">
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="text-right is-actions">
                        <Link
                          href={`/admin/verifications/${r.id}`}
                          className="btn-secondary btn-sm"
                          aria-label={`Review ${r.provider.businessName}`}
                        >
                          Review
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}
    </main>
  );
}
