'use client';

import { AlertsCard } from '@/components/alerts-card';
import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { needsNow } from '@/lib/now';
import { useI18n } from '@/components/locale-provider';
import { Globe, Lock } from 'lucide-react';
import { requestsApi, quotesApi, ApiError } from '@/lib/api';
import { QuoteThread } from '@/components/quote-thread';
import { RequestJourney } from '@/components/request-journey';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui/page';

/** Parse a `YYYY-MM-DD` value as a local calendar date, not UTC midnight. */
function localDateFromIso(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return new Date(value);
  return new Date(year, month - 1, day);
}

export default function RequestDetailPage() {
  const { translateMessage: tr, formats } = useI18n();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [request, setRequest] = useState<any>(null);
  const [quotes, setQuotes] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [justSent, setJustSent] = useState(false);

  useEffect(() => {
    setJustSent(new URLSearchParams(window.location.search).get('sent') === '1');
  }, []);

  const load = useCallback(async () => {
    try {
      const [req, qs] = await Promise.all([requestsApi.getOne(id), quotesApi.forRequest(id)]);
      setRequest(req);
      setQuotes(qs);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load this request');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <main className="page-narrow py-6 md:py-10">
        <Skeleton className="h-8 w-3/5" />
        <Skeleton className="mt-6 h-36 w-full" />
        <Skeleton className="mt-6 h-64 w-full" />
      </main>
    );
  }

  if (!request) {
    return (
      <main className="page-narrow py-6 md:py-10">
        <PageHeader title={tr('We could not open this request')} back={{ href: '/requests', label: tr('All requests') }} />
        <ErrorState
          title={error ?? 'Not found'}
          onRetry={() => {
            setLoading(true);
            setError(null);
            void load();
          }}
        />
      </main>
    );
  }

  const attributes = request.attributeSnapshots ?? [];
  // The client can open/close the competition while the request still
  // accepts quotes; a booked or cancelled request is frozen.
  const privacyEditable = ['OPEN', 'QUOTED', 'NEGOTIATING'].includes(request.status);

  function togglePrivacy() {
    if (toggling) return;
    setToggling(true);
    setError(null);
    requestsApi
      .setPrivacy(id, !request.isPublic)
      .then((updated) => {
        setError(null);
        setRequest(updated);
      })
      .catch((err: unknown) =>
        setError(err instanceof ApiError ? err.message : 'Could not update privacy'),
      )
      .finally(() => setToggling(false));
  }

  const facts: [string, string][] = [
    ...(request.preferredDate
      ? ([[tr('When'), needsNow(request) ? tr('Now') : [formats.date(localDateFromIso(request.preferredDate)), request.preferredTime].filter(Boolean).join(', ')]] as [string, string][])
      : []),
    ...(request.locationNote ? ([[tr('Where'), request.locationNote]] as [string, string][]) : []),
    ...attributes.map((a: any) => [a.attributeName, a.attributeValue] as [string, string]),
    ...(request.additionalNotes ? ([[tr('Notes'), request.additionalNotes]] as [string, string][]) : []),
  ];

  return (
    <main className="page-narrow py-6 md:py-10">
      <PageHeader title={request.title} description={request.service?.name} back={{ href: '/requests', label: tr('All requests') }} />

      {error && (
        <div className="alert alert-error mb-5" role="alert">
          {tr(error)}
        </div>
      )}
      {justSent && (
        <div className="alert alert-success mb-5" role="status">
          <div>
            <p className="font-semibold">{tr('Your request was sent')}</p>
            <p className="mt-0.5">
              {tr('Providers will reply with a price. We will tell you when they do. Nothing is booked or paid until you accept an offer.')}
            </p>
          </div>
        </div>
      )}

      {privacyEditable && quotes.length === 0 && (
        <AlertsCard
          className="mb-5"
          title={tr('Know when a price arrives')}
          body={tr('Turn on alerts and we tell you at once, also when this page is closed.')}
        />
      )}

      <RequestJourney request={request} quotes={quotes} />

      <section className="mt-10" aria-labelledby="offers-heading">
        <h2 id="offers-heading" className="section-title">
          {tr('Offers')} {quotes.length > 0 && <span className="tabular font-normal text-ink-600">({quotes.length})</span>}
        </h2>
        {quotes.length === 0 ? (
          <EmptyState
            className="mt-4"
            title={tr('No offers yet')}
            body={tr('Prices from providers appear here. We will tell you as soon as one arrives.')}
          />
        ) : (
          <div className="mt-4 space-y-5">
            {quotes.map((q) => (
              <QuoteThread
                key={q.id}
                quote={q}
                viewerRole="CLIENT"
                onChanged={load}
                onAccepted={(booking) => router.push(`/bookings/${booking.id}`)}
              />
            ))}
          </div>
        )}
      </section>

      <section className="mt-10" aria-labelledby="brief-heading">
        <h2 id="brief-heading" className="section-title">{tr('What you asked for')}</h2>
        <p className="wrap-anywhere mt-3 max-w-prose whitespace-pre-line text-ink-800">{request.description}</p>
        {facts.length > 0 && (
          <dl className="detail-list mt-4 border-t border-ink-200">
            {facts.map(([label, value]) => (
              <div key={label} className="detail-row">
                <dt className="detail-key">{label}</dt>
                <dd className="detail-value whitespace-pre-line">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {request.provider && (
          <div className="surface-panel mt-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex gap-2.5 text-md text-ink-800">
              {request.isPublic ? (
                <Globe className="mt-0.5 h-5 w-5 shrink-0 text-ink-600" aria-hidden="true" />
              ) : (
                <Lock className="mt-0.5 h-5 w-5 shrink-0 text-ink-600" aria-hidden="true" />
              )}
              {request.isPublic
                ? tr('Other providers can see this request and send offers too.')
                : `${tr('Sent only to')} ${request.provider.businessName}`}
            </p>
            {privacyEditable && (
              <button type="button" disabled={toggling} onClick={togglePrivacy} className="btn-secondary shrink-0">
                {tr(toggling ? 'Updating…' : request.isPublic ? 'Stop new offers' : 'Ask other providers too')}
              </button>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
