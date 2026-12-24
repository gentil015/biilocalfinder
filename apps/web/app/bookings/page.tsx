'use client';

import { useI18n } from '@/components/locale-provider';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CalendarClock, AlertCircle } from 'lucide-react';
import { bookingsApi } from '@/lib/api';
import { useSession } from '@/components/auth-provider';
import { JobsTabs } from '@/components/jobs-tabs';
import { StatusBadge } from '@/components/status-badge';
import { bookingStatusMeta } from '@/components/booking-flow';
import { PageHeader, EmptyState, LoadingBlock } from '@/components/ui/page';
import { formatBusinessName, formatCurrency, formatDisplayName, formatServiceTitle } from '@/lib/format';

/** The other side of the job: a provider wants the client's name, not their own. */
function counterpart(b: any, asProvider: boolean): string {
  const providerName = asProvider ? null : b.provider?.businessName;
  if (providerName) return formatBusinessName(providerName);
  const clientName = `${b.client?.user?.firstName ?? ''} ${b.client?.user?.lastName ?? ''}`.trim();
  return clientName ? formatDisplayName(clientName) : 'Booking';
}

export default function BookingsPage() {
  const { translateMessage: tr, t, formats } = useI18n();
  const { user, loading: sessionLoading, isProvider } = useSession();
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (sessionLoading || !user) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    // A provider can also hire others, so they have bookings on both sides.
    Promise.allSettled([
      bookingsApi.mineAsClient(),
      isProvider ? bookingsApi.mineAsProvider() : Promise.resolve([]),
    ])
      .then(([clientRes, providerRes]) => {
        if (cancelled) return;
        const items = [
          ...(providerRes.status === 'fulfilled' ? providerRes.value.map((b: any) => ({ ...b, asProvider: true })) : []),
          ...(clientRes.status === 'fulfilled' ? clientRes.value : []),
        ];
        setBookings(items);
        if (clientRes.status === 'rejected' && (!isProvider || providerRes.status === 'rejected')) {
          setError('Unable to load your bookings');
        }
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [reloadKey, user, sessionLoading, isProvider]);

  return (
    <main className="page-narrow py-6 md:py-8">
      <PageHeader
        title={isProvider ? tr('Bookings') : tr('My jobs')}
      />
      {!isProvider && <JobsTabs />}

      {loading && <LoadingBlock label={tr('Loading your bookings…')} />}

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="flex-1">{tr(error)}</span>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="shrink-0 rounded-lg border border-danger-200 bg-surface px-3 py-1.5 text-xs font-bold text-danger-700 transition hover:bg-danger-50"
          >
            {tr('Try again')}
          </button>
        </div>
      )}

      {!loading && !error && bookings.length === 0 && (
        <EmptyState
          icon={CalendarClock}
          title={tr('No bookings yet')}
          body={tr('When an offer is accepted, the job appears here.')}
          action={
            <Link href="/search" className="btn-primary btn-sm">
              {tr('Find a provider')}
            </Link>
          }
        />
      )}

      <ul className="space-y-3">
        {bookings.map((b) => (
          <li key={b.id}>
            <Link
              href={`/bookings/${b.id}`}
              className="surface-card-interactive group flex items-center justify-between gap-4 p-4 sm:p-5"
            >
              <div className="min-w-0 flex-1">
                <h3
                  className="truncate text-sm font-bold text-ink-950 group-hover:text-brand-700"
                  title={formatServiceTitle(b.serviceRequest?.title ?? b.serviceRequest?.service?.name)}
                >
                  {formatServiceTitle(b.serviceRequest?.title ?? b.serviceRequest?.service?.name)}
                </h3>
                <p className="mt-1 truncate text-sm text-ink-500" title={counterpart(b, b.asProvider)}>{counterpart(b, b.asProvider)}</p>
                {b.scheduledAt && (
                  <p className="meta-text mt-1 flex items-center gap-1.5">
                    <CalendarClock className="h-3.5 w-3.5 shrink-0 text-ink-400" aria-hidden="true" />
                    {tr('Scheduled')}{' '}
                    {formats.date(b.scheduledAt, {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </p>
                )}
                <p className="mt-1 text-xs leading-relaxed text-ink-400">
                  {t(bookingStatusMeta(b.status).summary)}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2">
                <StatusBadge status={b.status} />
                <p className="price-text">
                  {formatCurrency(b.agreedPrice, b.currency)}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
