'use client';

import { useI18n } from '@/components/locale-provider';
import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from '@/components/link';
import { Globe, Lock, Zap } from 'lucide-react';
import { needsNow } from '@/lib/now';
import { requestsApi, quotesApi, ApiError } from '@/lib/api';
import { QuoteThread } from '@/components/quote-thread';
import { SendQuoteForm } from '@/components/send-quote-form';
import { WorkspaceAssignment } from '@/components/workspace-assignment';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { ErrorState, LoadingBlock, PageHeader } from '@/components/ui/page';

export default function ProviderRequestDetailPage() {
  const { t, formats, translateMessage: tr } = useI18n();
  const { confirm, dialog } = useConfirm();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [request, setRequest] = useState<any>(null);
  const [quotes, setQuotes] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [declining, setDeclining] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [req, qs] = await Promise.all([requestsApi.getOne(id), quotesApi.forRequest(id)]);
      setRequest(req);
      setQuotes(qs);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('provider.requestDetail.error'));
    } finally {
      setLoading(false);
    }
  }, [id, t]);

  useEffect(() => {
    load();
  }, [load]);

  async function decline() {
    if (declining) return;
    const sure = await confirm({
      title: tr('Skip this request?'),
      body: tr('It will be removed from your list. You cannot undo this.'),
      confirmLabel: tr('Skip request'),
      destructive: true,
    });
    if (!sure) return;
    setDeclining(true);
    setActionError(null);
    try {
      await requestsApi.decline(id);
      router.push('/provider/requests');
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : t('requestActions.error'));
    } finally {
      setDeclining(false);
    }
  }

  if (loading)
    return (
      <main className="page-narrow py-6 md:py-10">
        <LoadingBlock label={t('provider.requestDetail.loading')} />
      </main>
    );

  if (error || !request)
    return (
      <main className="page-narrow py-6 md:py-10">
        <PageHeader title={tr('We could not open this request')} back={{ href: '/provider/requests', label: tr('All requests') }} />
        <ErrorState
          title={error ?? t('provider.requestDetail.notFound')}
          onRetry={() => {
            setLoading(true);
            setError(null);
            void load();
          }}
        />
      </main>
    );

  const myQuote = quotes[0];
  const acceptsQuotes = ['OPEN', 'QUOTED', 'NEGOTIATING'].includes(request.status);
  const clientName = request.client?.user
    ? `${request.client.user.firstName ?? ''} ${request.client.user.lastName ?? ''}`.trim()
    : '';
  const location = request.locationNote?.trim() || request.location?.name || t('provider.requests.noLocation');

  return (
    <main className="page-narrow py-6 md:py-10">
      <PageHeader
        title={request.title}
        description={[request.service?.name, clientName && t('provider.requests.client', { name: clientName })]
          .filter(Boolean)
          .join(' · ')}
        back={{ href: '/provider/requests', label: tr('All requests') }}
      />

      {['OPEN', 'QUOTED', 'NEGOTIATING'].includes(request.status) && needsNow(request) && <p className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-sun px-3 py-1 text-sm font-semibold text-home-night"><Zap className="h-4 w-4" aria-hidden="true" />{tr('Needs someone now')}</p>}
      <section className="surface-card" aria-labelledby="job-heading">
        <div className="p-5">
          <h2 id="job-heading" className="card-title">{t('provider.requestDetail.details')}</h2>
          <p className="wrap-anywhere mt-2 max-w-prose whitespace-pre-line text-ink-800">{request.description}</p>
        </div>
        <dl className="detail-list border-t border-ink-200 px-5">
          {(
            [
              [t('provider.requests.date'), [request.preferredDate ? formats.date(request.preferredDate) : t('provider.requests.noDate'), request.preferredTime].filter(Boolean).join(', ')],
              [t('provider.requests.location'), location],
              ...(request.attributeSnapshots ?? []).map((a: any) => [a.attributeName, a.attributeValue]),
              ...(request.additionalNotes ? [[t('provider.requestDetail.notes'), request.additionalNotes]] : []),
            ] as [string, string][]
          ).map(([label, value]) => (
            <div key={label} className="detail-row">
              <dt className="detail-key">{label}</dt>
              <dd className="detail-value whitespace-pre-line">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="flex items-center gap-2 border-t border-ink-200 px-5 py-3 text-sm text-ink-700">
          {request.providerId && !request.isPublic ? (
            <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          {t(
            request.isPublic
              ? 'provider.requestDetail.open'
              : request.providerId
                ? 'provider.requestDetail.direct'
                : 'provider.requestDetail.broadcast',
          )}
        </p>
      </section>

      <div className="mt-4 flex flex-wrap gap-2">
        {request.booking && (
          <Link href={`/bookings/${request.booking.id}`} className="btn-primary">
            {tr('Open booking')}
          </Link>
        )}
        {request.conversationId && (
          <Link href={`/messages/${request.conversationId}`} className="btn-secondary">
            {tr('Message')}
          </Link>
        )}
        {acceptsQuotes && !myQuote && (
          <button type="button" disabled={declining} aria-busy={declining} onClick={decline} className="btn-ghost">
            {declining ? t('requestActions.declining') : tr('Skip this request')}
          </button>
        )}
      </div>

      {actionError && (
        <div className="alert alert-error mt-4" role="alert">
          {actionError}
        </div>
      )}

      <div id="quote" className="mt-8">
        {myQuote ? (
          <QuoteThread quote={myQuote} viewerRole="PROVIDER" onChanged={load} />
        ) : acceptsQuotes ? (
          <SendQuoteForm requestId={request.id} currency={request.serviceOffering?.currency} onSent={load} />
        ) : (
          <div className="alert alert-info">{tr('This request is closed and no longer takes offers.')}</div>
        )}
      </div>
      <WorkspaceAssignment
        resource="request"
        resourceId={request.id}
        providerId={request.providerId}
        assignedMembershipId={request.assignedMembershipId}
        assignedMembership={request.assignedMembership}
        onAssigned={load}
      />
      {dialog}
    </main>
  );
}
