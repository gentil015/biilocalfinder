'use client';

import { useEffect, useState } from 'react';
import Link from '@/components/link';
import { MessageSquareWarning, ArrowRight } from 'lucide-react';
import { adminDisputesApi } from '@/lib/api';
import { StatusBadge } from '@/components/status-badge';
import { PageHeader, Panel, StatCard, EmptyState, LoadingBlock, ErrorState } from '@/components/ui/page';

const STATUSES = ['OPEN', 'RESPONDED', 'UNDER_REVIEW', 'RESOLVED', 'REJECTED'];

const CATEGORY_LABEL: Record<string, string> = {
  SERVICE_NOT_AS_DESCRIBED: 'Not as described',
  NO_SHOW: 'No-show',
  DAMAGE_OR_LOSS: 'Damage or loss',
  UNPROFESSIONAL_CONDUCT: 'Conduct',
  PAYMENT_DISAGREEMENT: 'Payment',
  OTHER: 'Other',
};

function statusLabel(status: string) {
  const text = status.replace(/_/g, ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function ageInDays(iso: string) {
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));
}

export default function AdminDisputesPage() {
  const [status, setStatus] = useState('OPEN');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    setLoadError(false);
    adminDisputesApi
      .list(status)
      .then(setData)
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, [status, reloadKey]);

  const items: any[] = data?.items ?? [];
  // The queue is ordered oldest first, so the head of the list is the item
  // that has been waiting longest — the number that decides what to pick next.
  const oldestDays = items.length > 0 ? ageInDays(items[0].createdAt) : 0;

  return (
    <main className="page-workspace py-6 md:py-8">
      <PageHeader
        title="Disputes"
        description="Oldest first. Read both sides, then decide."
      />

      <div className="tabs mb-5" role="group" aria-label="Filter disputes by status">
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


      {loading && <LoadingBlock label="Loading disputes…" />}

      {!loading && loadError && (
        <ErrorState title="Could not load disputes. Check your connection and try again." onRetry={() => setReloadKey((key) => key + 1)} />
      )}

      {!loading && !loadError && items.length === 0 && (
        <EmptyState
          icon={MessageSquareWarning}
          title={`Nothing ${statusLabel(status).toLowerCase()}`}
          body="No disputes are sitting in this state. Try another status above."
        />
      )}

      {!loading && items.length > 0 && (
        <Panel bodyClassName="p-0">
          <div className="table-wrap">
            <table className="table data-table">
              <thead>
                <tr>
                  <th scope="col">Dispute</th>
                  <th scope="col">Parties</th>
                  <th scope="col" className="w-32">
                    Booking
                  </th>
                  <th scope="col" className="w-32 text-right">
                    Activity
                  </th>
                  <th scope="col" className="w-28">
                    Status
                  </th>
                  <th scope="col" className="w-28 text-right">
                    <span className="sr-only">Open</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((d: any) => (
                  <tr key={d.id}>
                    <td className="max-w-[20rem] is-primary">
                      <Link href={`/admin/disputes/${d.id}`} className="group block min-w-0">
                        <p className="truncate text-sm font-semibold text-ink-950 group-hover:text-brand-700">
                          {d.reason}
                        </p>
                        <p className="mt-1 text-sm text-ink-600">
                          {CATEGORY_LABEL[d.category] ?? d.category.replace(/_/g, ' ').toLowerCase()}
                        </p>
                      </Link>
                    </td>
                    <td data-label="Parties" className="text-sm text-ink-600">
                      <span className="block truncate">
                        {d.raisedBy.firstName} {d.raisedBy.lastName}
                      </span>
                      <span className="block truncate text-ink-500">vs {d.respondent.firstName} {d.respondent.lastName}</span>
                    </td>
                    <td data-label="Booking">
                      <span className="block text-sm tabular text-ink-600">#{d.booking.id.slice(0, 8)}</span>
                      <StatusBadge status={d.booking.status} />
                    </td>
                    <td data-label="Activity" className="text-right">
                      <span className="block text-sm font-semibold tabular text-ink-900">
                        {d._count.messages}
                        <span className="ml-1 text-xs font-medium text-ink-500">msg</span>
                      </span>
                      <span className="block text-sm tabular text-ink-600">{d._count.evidence} evidence</span>
                    </td>
                    <td data-label="Status">
                      <StatusBadge status={d.status} />
                    </td>
                    <td className="text-right is-actions">
                      <Link
                        href={`/admin/disputes/${d.id}`}
                        className="btn-secondary btn-sm"
                        aria-label={`Open dispute ${d.reason}`}
                      >
                        Open
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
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
