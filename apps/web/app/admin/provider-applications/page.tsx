'use client';

import { useEffect, useState } from 'react';
import Link from '@/components/link';
import { ArrowRight, Briefcase } from 'lucide-react';
import { adminProviderApplicationsApi } from '@/lib/api';
import { StatusBadge } from '@/components/status-badge';
import { PageHeader, Panel, EmptyState, LoadingBlock, ErrorState } from '@/components/ui/page';

const STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;

function statusLabel(status: string) {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

export default function AdminProviderApplicationsPage() {
  const [status, setStatus] = useState<(typeof STATUSES)[number]>('PENDING');
  const [items, setItems] = useState<any[]>([]);
  const [all, setAll] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    setLoadError(false);
    // One unfiltered fetch keeps the stat cards accurate no matter which chip
    // is selected; the visible list is filtered client-side.
    adminProviderApplicationsApi
      .list()
      .then((rows) => {
        setAll(rows);
        setItems(rows.filter((r) => r.status === status));
      })
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  // Re-filter when the chip changes without refetching.
  useEffect(() => {
    setItems(all.filter((r) => r.status === status));
  }, [status, all]);

  const pendingCount = all.filter((r) => r.status === 'PENDING').length;

  return (
    <main className="page-workspace py-6 md:py-8">
      <PageHeader
        title="Provider applications"
        description="Clients who want to offer services. Oldest first."
      />

      <div className="tabs mb-5" role="group" aria-label="Filter applications by status">
        {STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatus(s)}
            aria-pressed={status === s}
            className="tab"
          >
            {statusLabel(s)}
            {s === 'PENDING' && pendingCount > 0 && <span className="count-pill">{pendingCount}</span>}
          </button>
        ))}
      </div>


      {loading && <LoadingBlock label="Loading applications…" />}

      {!loading && loadError && (
        <ErrorState title="Could not load provider applications. Check your connection and try again." onRetry={() => setReloadKey((key) => key + 1)} />
      )}

      {!loading && !loadError && items.length === 0 && (
        <EmptyState
          icon={Briefcase}
          title={`Nothing ${statusLabel(status).toLowerCase()}`}
          body="No provider applications are in this state. Try another status above."
        />
      )}

      {!loading && items.length > 0 && (
        <Panel bodyClassName="p-0">
          <div className="table-wrap">
            <table className="table data-table">
              <thead>
                <tr>
                  <th scope="col">Applicant</th>
                  <th scope="col">Business</th>
                  <th scope="col" className="w-28">
                    Type
                  </th>
                  <th scope="col" className="w-24 text-right">
                    Services
                  </th>
                  <th scope="col" className="w-32">
                    Submitted
                  </th>
                  <th scope="col" className="w-28">
                    Status
                  </th>
                  <th scope="col" className="w-24 text-right">
                    <span className="sr-only">Review</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((a) => (
                  <tr key={a.id}>
                    <td className="is-primary">
                      <span className="block font-semibold text-ink-900">
                        {a.user?.firstName} {a.user?.lastName}
                      </span>
                      <span className="block text-sm text-ink-500">{a.user?.email}</span>
                    </td>
                    <td data-label="Business">
                      <span className="block text-ink-800">{a.businessName}</span>
                      {a.phone && <span className="block text-sm text-ink-500">{a.phone}</span>}
                    </td>
                    <td data-label="Type" className="text-sm capitalize text-ink-600">{a.providerType.toLowerCase()}</td>
                    <td data-label="Services" className="text-right tabular">{a.categories?.length ?? 0}</td>
                    <td data-label="Submitted" className="whitespace-nowrap text-sm text-ink-600">
                      {new Date(a.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                    <td data-label="Status">
                      <StatusBadge status={a.status} />
                    </td>
                    <td className="text-right is-actions">
                      <Link
                        href={`/admin/provider-applications/${a.id}`}
                        className="btn-secondary btn-sm whitespace-nowrap"
                      >
                        Review <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </main>
  );
}