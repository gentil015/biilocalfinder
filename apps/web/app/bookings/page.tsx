'use client';

import { useI18n } from '@/components/locale-provider';
import { useEffect, useState } from 'react';
import Link from '@/components/link';
import { bookingsApi } from '@/lib/api';
import { useSession } from '@/components/auth-provider';
import { JobRow, JobsTabs } from '@/components/jobs-tabs';
import { RegularList } from '@/components/regular-booking';
import { bookingStatusMeta } from '@/components/booking-flow';
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from '@/components/ui/page';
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
    <main className="page-narrow py-6 md:py-10">
      <PageHeader
        title={isProvider ? tr('Bookings') : tr('My jobs')}
      />
      {!isProvider && <JobsTabs />}
      {user && <RegularList />}

      {error ? (
        <ErrorState title={error} onRetry={() => setReloadKey((key) => key + 1)} />
      ) : loading ? (
        <LoadingBlock label="Loading your bookings…" />
      ) : bookings.length === 0 ? (
        <EmptyState
          title={tr('No bookings yet')}
          body={tr('When an offer is accepted, the job appears here.')}
          action={
            <Link href={isProvider ? '/provider/requests' : '/search'} className="btn-primary">
              {isProvider ? tr('See my requests') : tr('Find a provider')}
            </Link>
          }
        />
      ) : (
        <ul className="surface-card divide-y divide-ink-200 overflow-hidden">
          {bookings.map((b) => (
            <JobRow
              key={b.id}
              href={`/bookings/${b.id}`}
              title={formatServiceTitle(b.serviceRequest?.title ?? b.serviceRequest?.service?.name)}
              state={t(bookingStatusMeta(b.status).label)}
              waiting={b.status === 'ACCEPTED' || (b.asProvider && ['CONFIRMED', 'IN_PROGRESS'].includes(b.status))}
              detail={[
                counterpart(b, b.asProvider),
                b.scheduledAt && formats.date(b.scheduledAt, { weekday: 'short', day: 'numeric', month: 'short' }),
              ]
                .filter(Boolean)
                .join(' · ')}
              aside={formatCurrency(b.agreedPrice, b.currency)}
            />
          ))}
        </ul>
      )}
    </main>
  );
}
