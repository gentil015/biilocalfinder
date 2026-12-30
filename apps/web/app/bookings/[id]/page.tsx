'use client';

import { useI18n } from '@/components/locale-provider';
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from '@/components/link';
import { ChevronDown, Star } from 'lucide-react';
import { bookingsApi, reviewsApi, ApiError } from '@/lib/api';
import { OnTheWay } from '@/components/on-the-way';
import { BookingPromise } from '@/components/promise';
import { RegularCard } from '@/components/regular-booking';
import { ReviewForm } from '@/components/review-form';
import { BookingTools, DownloadPdf } from '@/components/business/booking-tools';
import { businessApi } from '@/lib/business-api';
import { WorkspaceAssignment } from '@/components/workspace-assignment';
import { ErrorState, PageHeader, Skeleton } from '@/components/ui/page';
import { BookingTimeline, bookingStatusLabel } from '@/components/booking-flow';
import { useMoneyLabel } from '@/components/pricing';
import { formatBusinessName, formatDisplayName, formatServiceTitle } from '@/lib/format';
import { AuthLoading, SignInRequired, useAuthGate } from '@/components/sign-in-required';

/** A booking is an agreement, so the price and the payment arrangement sit at
 *  the top — that is the first thing either party opens this page to check. */
export default function BookingDetailPage() {
  const { translateMessage: tr, t, formats } = useI18n();
  const money = useMoneyLabel();
  const { id } = useParams<{ id: string }>();
  const { allowed, loading: authLoading } = useAuthGate();
  const [booking, setBooking] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [reviewInfo, setReviewInfo] = useState<{ review: any; canReview: boolean } | null>(null);

  const load = useCallback(async () => {
    if (!allowed) return;
    try {
      const b = await bookingsApi.getOne(id);
      setBooking(b);
      if (b.status === 'COMPLETED') {
        reviewsApi
          .forBooking(id)
          .then(setReviewInfo)
          .catch(() => setReviewInfo(null));
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load this booking');
    } finally {
      setLoading(false);
    }
  }, [allowed, id]);

  useEffect(() => {
    load();
  }, [load]);

  async function transition(to: string) {
    setBusy(true);
    setError(null);
    try {
      await bookingsApi.updateStatus(id, to);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update booking');
    } finally {
      setBusy(false);
    }
  }

  if (authLoading) {
    return (
      <main className="page-narrow py-6 md:py-10">
        <AuthLoading />
      </main>
    );
  }
  if (!allowed) {
    return <SignInRequired title={tr('Booking')} />;
  }

  if (loading) {
    return (
      <main className="page-narrow py-6 md:py-10">
        <Skeleton className="h-8 w-3/5" />
        <Skeleton className="mt-6 h-48 w-full" />
        <Skeleton className="mt-6 h-40 w-full" />
      </main>
    );
  }

  if (error && !booking) {
    return (
      <main className="page-narrow py-6 md:py-10">
        <PageHeader title={tr('We could not open this booking')} back={{ href: '/bookings', label: tr('All bookings') }} />
        <ErrorState
          title={error}
          onRetry={() => {
            setLoading(true);
            setError(null);
            void load();
          }}
        />
      </main>
    );
  }

  const counterpart =
    booking.viewerRole === 'CLIENT'
      ? formatBusinessName(booking.provider?.businessName)
      : formatDisplayName(
          `${booking.client?.user?.firstName ?? ''} ${booking.client?.user?.lastName ?? ''}`.trim(),
        );

  // A question for the provider comes first; the rest is less urgent than the job.
  const toAnswer = booking.viewerRole === 'PROVIDER' && booking.regular?.status === 'ASKED';
  const regular = <RegularCard key={`${id}-${booking.regular?.status}`} booking={booking} name={counterpart} onChanged={load} />;

  const scheduled = booking.scheduledAt ? new Date(booking.scheduledAt) : null;

  const price = money(
    booking.agreement?.finalPrice ?? booking.agreedPrice,
    booking.agreement?.currency ?? booking.currency,
  );

  return (
    <main className="page-narrow py-6 md:py-10">
      <PageHeader
        title={formatServiceTitle(booking.serviceRequest?.title ?? booking.serviceRequest?.service?.name)}
        description={counterpart}
        back={{ href: '/bookings', label: tr('All bookings') }}
      />

      {error && (
        <div className="alert alert-error mb-5" role="alert">
          {tr(error)}
        </div>
      )}

      {booking.confirmedLater && (
        <p className="mb-5 rounded-2xl bg-ink-100 px-4 py-3 text-md text-ink-700">{tr('Confirmed later: this job was not booked here first. You both said that it was done.')}</p>
      )}
      {toAnswer && <div className="mb-6">{regular}</div>}
      <OnTheWay booking={booking} name={counterpart} onChanged={load} />

      <BookingTimeline
        status={booking.status}
        history={booking.statusHistory}
        viewerRole={booking.viewerRole}
        busy={busy}
        onTransition={transition}
      />

      {booking.status === 'COMPLETED' && booking.viewerRole === 'CLIENT' && reviewInfo?.canReview && (
        <div className="mt-6">
          <ReviewForm bookingId={id} onSubmitted={() => reviewsApi.forBooking(id).then(setReviewInfo)} />
        </div>
      )}

      {!toAnswer && regular}

      <section className="surface-card mt-6" aria-labelledby="agreement-heading">
        <h2 id="agreement-heading" className="card-title px-5 pt-5">{tr('What you agreed')}</h2>
        <dl className="mt-3 grid gap-4 px-5 pb-5 sm:grid-cols-2 sm:gap-5">
          <div>
            <dt className="text-sm text-ink-600">{tr('Price')}</dt>
            <dd className="tabular mt-0.5 font-display text-h2 text-ink-950">{price}</dd>
          </div>
          <div>
            <dt className="text-sm text-ink-600">{t('booking.page.agreedDate')}</dt>
            <dd className="mt-0.5 font-display text-h2 text-ink-950">
              {scheduled
                ? formats.date(scheduled, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
                : t('booking.page.dateNotSet')}
            </dd>
          </div>
          {(booking.quote?.place || booking.serviceRequest?.locationNote) && (
            <div className="border-t border-ink-200 pt-4 sm:col-span-2">
              <dt className="text-sm text-ink-600">{tr('Place')}</dt>
              <dd className="wrap-anywhere mt-0.5 text-ink-900">{booking.quote?.place || booking.serviceRequest.locationNote}</dd>
            </div>
          )}
          {(booking.agreement?.conditions || booking.status === 'ACCEPTED') && (
            <div className="border-t border-ink-200 pt-4 sm:col-span-2">
              <dt className="text-sm text-ink-600">{t('pricing.conditions')}</dt>
              <dd className="wrap-anywhere mt-0.5 whitespace-pre-line text-ink-900">{booking.agreement?.conditions || t('pricing.noConditions')}</dd>
            </div>
          )}
        </dl>
        {booking.viewerRole === 'CLIENT' && booking.doneBy && (
          <p className="border-t border-ink-200 px-5 py-4 text-md text-ink-800">
            {tr('This job will be done by')}{' '}
            <Link href={`/providers/${booking.doneBy.id}`} className="text-link">{formatBusinessName(booking.doneBy.businessName)}</Link>.{' '}
            {tr('Your agreement stays with')} {counterpart}.
          </p>
        )}
        {booking.paymentArrangementNote && (
          <p className="border-t border-ink-200 px-5 py-4 text-md text-ink-700">{tr(booking.paymentArrangementNote)}</p>
        )}
      </section>

      {booking.status === 'COMPLETED' && (
        <div className="mt-6">
          <DownloadPdf label="Download the job summary (PDF)" download={() => businessApi.bookingPdf(id)} />
        </div>
      )}

      {reviewInfo?.review && (
        <section className="surface-card mt-6 p-5" aria-labelledby="review-heading">
          <h2 id="review-heading" className="card-title">{tr('Your review')}</h2>
          <p className="tabular mt-2 flex items-center gap-1.5 font-semibold text-ink-950">
            <Star className="h-5 w-5 fill-rating-400 text-rating-400" aria-hidden="true" />
            {reviewInfo.review.rating} / 5
          </p>
          {reviewInfo.review.comment && <p className="wrap-anywhere mt-2 whitespace-pre-line text-ink-800">{reviewInfo.review.comment}</p>}
          {reviewInfo.review.providerResponse && (
            <div className="mt-4 border-l-2 border-brand-700 pl-4 text-md text-ink-700">
              <p className="font-semibold text-ink-950">{tr('Provider response')}</p>
              <p className="wrap-anywhere mt-0.5">{reviewInfo.review.providerResponse.text}</p>
            </div>
          )}
        </section>
      )}

      {booking.viewerRole === 'PROVIDER' && (
        <div className="mt-6">
          <WorkspaceAssignment
            resource="booking"
            resourceId={booking.id}
            providerId={booking.providerId}
            assignedMembershipId={booking.assignedMembershipId}
            assignedMembership={booking.assignedMembership}
            onAssigned={load}
          />
          <BookingTools booking={booking} onChanged={load} />
        </div>
      )}

      {booking.statusHistory?.length > 0 && (
        <details className="group mt-6 border-y border-ink-200">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between font-semibold text-ink-950 [&::-webkit-details-marker]:hidden">
            {tr('What happened so far')}
            <ChevronDown className="h-5 w-5 text-ink-500 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <ol className="space-y-3 pb-5 text-md">
            {booking.statusHistory.map((h: any) => (
              <li key={h.id} className="flex flex-wrap justify-between gap-x-4">
                <span className="text-ink-900">
                  {t(bookingStatusLabel(h.toStatus))}
                  {h.note && <span className="text-ink-600">: {h.note}</span>}
                </span>
                <time dateTime={h.createdAt} className="tabular text-ink-600">{formats.date(h.createdAt)}</time>
              </li>
            ))}
          </ol>
        </details>
      )}

      {!['REQUESTED', 'QUOTED', 'NEGOTIATING'].includes(booking.status) && (
        <section className="mt-8">
          <h2 className="section-title mb-3">{tr('Is something wrong?')}</h2>
          {booking.viewerRole === 'CLIENT' && <BookingPromise booking={booking} />}
          <p className="body-text">
            {tr('Tell us about the work, the price or how you were treated. You can both explain, and our team reads it. We cannot move or return money.')}
          </p>
          <Link href={`/disputes/new?bookingId=${id}`} className="btn-secondary mt-3">
            {tr('Report a problem')}
          </Link>
        </section>
      )}
    </main>
  );
}
