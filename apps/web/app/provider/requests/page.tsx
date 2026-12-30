'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from '@/components/link';
import { CalendarDays, Inbox, MapPin, Zap } from 'lucide-react';
import { requestsApi, ApiError } from '@/lib/api';
import { REQUEST_STAGES, requestStage, type RequestStage } from '@/lib/provider-requests';
import { needsNow } from '@/lib/now';
import { formatCurrency } from '@/lib/format';
import { useI18n } from '@/components/locale-provider';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from '@/components/ui/page';

export default function IncomingRequestsPage() {
  const { t, formats, translateMessage: tr } = useI18n();
  const { confirm, dialog } = useConfirm();
  const [requests, setRequests] = useState<any[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState<RequestStage>('new');
  const [decliningId, setDecliningId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<{ id: string; message: string } | null>(null);

  const load = useCallback(() => {
    setError(null);
    requestsApi
      .incoming()
      .then(setRequests)
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : t('provider.requests.error')));
  }, [t]);
  useEffect(() => load(), [load]);

  async function decline(id: string) {
    const sure = await confirm({
      title: tr('Skip this request?'),
      body: tr('It will be removed from your list. You cannot undo this.'),
      confirmLabel: tr('Skip request'),
      destructive: true,
    });
    if (!sure) return;
    setDecliningId(id);
    setActionError(null);
    try {
      await requestsApi.decline(id);
      setRequests((current) => current?.filter((r) => r.id !== id) ?? null);
    } catch (err) {
      setActionError({ id, message: err instanceof ApiError ? err.message : t('requestActions.error') });
    } finally {
      setDecliningId(null);
    }
  }

  const visible = (requests ?? []).filter((r) => requestStage(r) === stage);
  const current = REQUEST_STAGES.find((s) => s.id === stage)!;

  return (
    <main className="page-narrow py-6 md:py-10">
      <PageHeader title={tr('Requests')} description={tr('People asking for your services. Reply with your price to win the job.')} />

      {error && <ErrorState title={error} onRetry={load} />}
      {!requests && !error && <LoadingBlock label={t('provider.requests.loading')} />}

      {requests && (
        <>
          <div className="tabs mb-5" role="group" aria-label={tr('Show')}>
            {REQUEST_STAGES.map((option) => {
              const count = requests.filter((r) => requestStage(r) === option.id).length;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={stage === option.id}
                  onClick={() => setStage(option.id)}
                  className="tab"
                >
                  {tr(option.label)}
                  {count > 0 && <span className="count-pill">{count}</span>}
                </button>
              );
            })}
          </div>

          {visible.length === 0 && (
            <EmptyState
              icon={Inbox}
              title={tr(current.empty)}
              action={
                stage === 'new' ? (
                  <Link href="/provider/offerings" className="btn-secondary">{tr('Check my services')}</Link>
                ) : undefined
              }
            />
          )}

          <ul className="space-y-3">
            {visible.map((r) => {
              const place = r.locationNote?.trim() || r.location?.label || r.location?.city;
              const quote = r.quotes?.[0];
              const clientName = r.client?.user?.firstName;
              const href = r.booking ? `/bookings/${r.booking.id}` : `/provider/requests/${r.id}`;
              return (
                <li key={r.id} className="surface-card p-5">
                  <Link href={href} className="group block">
                    {stage === 'new' && needsNow(r) && <p className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-sun px-3 py-1 text-sm font-semibold text-home-night"><Zap className="h-4 w-4" aria-hidden="true" />{tr('Needs someone now')}</p>}
                    <h2 className="card-title group-hover:underline">{r.title}</h2>
                    {clientName && <p className="mt-0.5 text-sm text-ink-600">{t('provider.requests.client', { name: clientName })}</p>}
                    {r.description && <p className="mt-2 line-clamp-3 text-md text-ink-800">{r.description}</p>}
                    <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-ink-600">
                      {r.preferredDate && (
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays className="h-4 w-4 text-ink-400" aria-hidden="true" />
                          {formats.date(r.preferredDate)}
                        </span>
                      )}
                      {place && (
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-4 w-4 text-ink-400" aria-hidden="true" />
                          {place}
                        </span>
                      )}
                    </p>
                    {quote && (
                      <p className="mt-2 text-sm font-semibold text-ink-900">
                        {tr('Your price')}: {formatCurrency(quote.price, quote.currency)}
                      </p>
                    )}
                  </Link>

                  <div className="mt-4 flex flex-wrap gap-2 border-t border-ink-200 pt-4">
                    <Link href={stage === 'new' ? `${href}#quote` : href} className={stage === 'new' ? 'btn-primary' : 'btn-secondary'}>
                      {tr(stage === 'new' ? 'Send my price' : r.booking ? 'Open booking' : 'View offer')}
                    </Link>
                    {r.conversationId && stage !== 'past' && (
                      <Link href={`/messages/${r.conversationId}`} className="btn-secondary">{tr('Message')}</Link>
                    )}
                    {stage === 'new' && (
                      <button
                        type="button"
                        disabled={decliningId === r.id}
                        onClick={() => void decline(r.id)}
                        className="btn-ghost"
                      >
                        {decliningId === r.id ? t('requestActions.declining') : tr('Skip')}
                      </button>
                    )}
                  </div>
                  {actionError && actionError.id === r.id && <p className="error-text mt-2" role="alert">{actionError.message}</p>}
                </li>
              );
            })}
          </ul>
        </>
      )}
      {dialog}
    </main>
  );
}
