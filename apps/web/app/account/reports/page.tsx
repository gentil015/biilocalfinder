'use client';

import { useI18n } from '@/components/locale-provider';
import { useEffect, useState } from 'react';
import Link from '@/components/link';
import { ShieldCheck } from 'lucide-react';
import { reportsApi, trustReportsApi, ApiError } from '@/lib/api';
import { PageHeader, EmptyState, LoadingBlock, ErrorState } from '@/components/ui/page';

const STATUS_TONE: Record<string, string> = {
  OPEN: 'badge-warning',
  UNDER_REVIEW: 'badge-info',
  PENDING: 'badge-warning',
  UNDER_INVESTIGATION: 'badge-info',
  ADDITIONAL_INFORMATION_REQUIRED: 'badge-warning',
  ESCALATED: 'badge-danger',
  RESOLVED: 'badge-success',
  DISMISSED: 'badge-neutral',
};

const TARGET_LABEL: Record<string, string> = {
  USER: 'User',
  PROVIDER: 'Provider',
  MESSAGE: 'Message',
  BOOKING: 'Booking',
  REVIEW: 'Review',
  SERVICE_OFFERING: 'Service',
};

function statusLabel(status: string) {
  return status.replace(/_/g, ' ').toLowerCase();
}

export default function AccountReportsPage() {
  const { translateMessage: tr, formats } = useI18n();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  function load() {
    setLoading(true);
    setError(null);
    Promise.all([reportsApi.mine(), trustReportsApi.mine()])
      .then(([existing, trustReports]) => setItems([
        ...existing,
        ...trustReports.map((report) => ({
          ...report,
          reason: report.category.replace(/_/g, ' '),
          details: report.description,
          targetType: 'PROVIDER',
          target: report.reportedUser,
        })),
      ]))
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load your reports'))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    void load();
  }, []);

  return (
    <main className="page-narrow py-6 md:py-10">
      <PageHeader
        title="My reports"
        description="Reports you have sent to the trust and safety team, and how each one was handled."
        back={{ href: '/account', label: 'Account' }}
      />

      {loading && <LoadingBlock label="Loading your reports…" />}

      {error && <ErrorState title={error} onRetry={() => void load()} />}

      {!loading && !error && items.length === 0 && (
        <EmptyState
          icon={ShieldCheck}
          title="No reports"
          body="Reports you submit from a provider profile, review, or message will appear here."
        />
      )}

      {!loading && !error && items.length > 0 && (
        <ul className="space-y-3">
          {items.map((report) => (
            <li key={report.id} className="surface-card p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-sm font-semibold text-ink-950">
                    <span className="wrap-anywhere">{report.reason}</span>
                  </p>
                  <p className="mt-1.5 text-sm text-ink-600">
                    {TARGET_LABEL[report.targetType] ?? report.targetType.replace(/_/g, ' ')} ·{' '}
                    {tr(report.category.charAt(0) + report.category.slice(1).replace(/_/g, ' ').toLowerCase())} ·{' '}
                    {formats.date(report.createdAt)}
                  </p>
                  {report.details && (
                    <p className="mt-2 text-sm text-ink-600">{report.details}</p>
                  )}
                </div>
                <span className={`badge shrink-0 ${STATUS_TONE[report.status] ?? 'badge-neutral'}`}>
                  {tr(statusLabel(report.status).charAt(0).toUpperCase() + statusLabel(report.status).slice(1))}
                </span>
              </div>

              {report.resolution && (
                <div className="mt-3 rounded-lg border border-ink-200 bg-ink-50/60 p-3">
                  <p className="text-xs font-semibold text-ink-600">{tr('Outcome')}</p>
                  <p className="mt-1 text-sm text-ink-700">{report.resolution}</p>
                </div>
              )}

              {report.status === 'RESOLVED' || report.status === 'DISMISSED' ? (
                <p className="mt-3 text-xs text-ink-500">
                  {tr('Closed')}{' '}{report.resolvedAt ? formats.date(report.resolvedAt) : ''}
                </p>
              ) : (
                <p className="mt-3 text-xs text-ink-500">
                  {tr('Our team is reviewing this report. You will see the outcome here.')}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
