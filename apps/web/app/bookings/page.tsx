'use client';

import { useI18n } from '@/components/locale-provider';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CalendarClock, AlertCircle } from 'lucide-react';
import { bookingsApi } from '@/lib/api';
import { StatusBadge } from '@/components/status-badge';
import { bookingStatusMeta } from '@/components/booking-flow';
import { PageHeader, EmptyState, LoadingBlock } from '@/components/ui/page';
import { AuthLoading, SignInRequired, useAuthGate } from '@/components/sign-in-required';
import { formatBusinessName, formatDisplayName, formatServiceTitle } from '@/lib/format';

function counterpart(b: any): string {
  const providerName = b.provider?.businessName;
  if (providerName) return formatBusinessName(providerName);
  const clientName = `${b.client?.user?.firstName ?? ''} ${b.client?.user?.lastName ?? ''}`.trim();
  return clientName ? formatDisplayName(clientName) : 'Booking';
}

export default function BookingsPage() {
  const { translateMessage: tr, t } = useI18n();
  const { allowed, loading: authLoading } = useAuthGate();
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    // Try both — the failing one 403s harmlessly depending on the viewer's role.
    Promise.allSettled([bookingsApi.mineAsClient(), bookingsApi.mineAsProvider()])
      .then(([clientRes, providerRes]) => {
        if (cancelled) return;
        const items = [
          ...(clientRes.status === 'fulfilled' ? clientRes.value : []),
          ...(providerRes.status === 'fulfilled' ? providerRes.value : []),
        ];
        setBookings(items);
        if (clientRes.status === 'rejected' && providerRes.status === 'rejected') {
          setError('Unable to load your bookings');
        }
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [allowed, reloadKey]);

  if (authLoading) return <main className="page-narrow py-6 md:py-8"><AuthLoading /></main>;
  if (!allowed) {
    return (
      <SignInRequired
        eyebrow={tr('Schedule')}
        title={tr('Your bookings')}
        description={tr("Every job you've agreed — as a client or a provider. Open one to see its stage and exactly what happens next.")}
      />
    );
  }

  return (
    <main className="page-narrow py-6 md:py-8">
      <PageHeader
        eyebrow={tr("Schedule")}
        title={tr('Your bookings')}
        description={tr("Every job you've agreed — as a client or a provider. Open one to see its stage and exactly what happens next.")}
      />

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
          body={tr('Once you accept a quote, the booking appears here with its status and agreed price.')}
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
                <p className="mt-1 truncate text-sm text-ink-500" title={counterpart(b)}>{counterpart(b)}</p>
                {b.scheduledAt && (
                  <p className="meta-text mt-1 flex items-center gap-1.5">
                    <CalendarClock className="h-3.5 w-3.5 shrink-0 text-ink-400" aria-hidden="true" />
                    {tr('Scheduled')}{' '}
                    {new Date(b.scheduledAt).toLocaleDateString(undefined, {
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
                  {Number(b.agreedPrice).toLocaleString()}{' '}
                  <span className="text-xs font-semibold text-ink-400">{b.currency}</span>
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
