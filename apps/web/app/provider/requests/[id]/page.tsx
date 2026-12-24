'use client';

import { useI18n } from '@/components/locale-provider';
import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { AlertCircle, Globe, Lock } from 'lucide-react';
import { requestsApi, quotesApi, ApiError } from '@/lib/api';
import { QuoteThread } from '@/components/quote-thread';
import { SendQuoteForm } from '@/components/send-quote-form';
import { WorkspaceAssignment } from '@/components/workspace-assignment';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { PageHeader, Panel, LoadingBlock } from '@/components/ui/page';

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
      <main className="page-narrow py-6 md:py-8">
        <LoadingBlock label={t('provider.requestDetail.loading')} />
      </main>
    );

  if (error || !request)
    return (
      <main className="page-narrow py-6 md:py-8">
        <div className="alert alert-error" role="alert">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="flex flex-1 flex-wrap items-center justify-between gap-2">
            <span>{error ?? t('provider.requestDetail.notFound')}</span>
            {error && (
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  setError(null);
                  void load();
                }}
                className="btn-secondary btn-sm"
              >
                {t('common.tryAgain')}
              </button>
            )}
          </div>
        </div>
      </main>
    );

  const myQuote = quotes[0];
  const acceptsQuotes = ['OPEN', 'QUOTED', 'NEGOTIATING'].includes(request.status);
  const clientName = request.client?.user
    ? `${request.client.user.firstName ?? ''} ${request.client.user.lastName ?? ''}`.trim()
    : '';
  const location = request.locationNote?.trim() || request.location?.name || t('provider.requests.noLocation');

  return (
    <main className="page-narrow py-6 md:py-8">
      <PageHeader
        title={request.title}
        description={[request.service?.name, clientName && t('provider.requests.client', { name: clientName })]
          .filter(Boolean)
          .join(' · ')}
      />

      <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-brand-700">
        {request.isPublic ? (
          <>
            <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {t('provider.requestDetail.open')}
          </>
        ) : request.providerId ? (
          <>
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {t('provider.requestDetail.direct')}
          </>
        ) : (
          <>
            <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {t('provider.requestDetail.broadcast')}
          </>
        )}
      </p>

      <Panel title={t('provider.requestDetail.details')} className="mt-6">
        <p className="prose-copy">{request.description}</p>

        <dl className="mt-5 grid gap-x-6 gap-y-3 border-t border-ink-100 pt-5 sm:grid-cols-2">
          <div className="detail-row border-0 py-0">
            <dt className="detail-key">{t('provider.requests.service')}</dt>
            <dd className="detail-value">{request.service?.name ?? t('provider.requests.noService')}</dd>
          </div>
          <div className="detail-row border-0 py-0">
            <dt className="detail-key">{t('provider.requests.date')}</dt>
            <dd className="detail-value">
              {request.preferredDate ? formats.date(request.preferredDate) : t('provider.requests.noDate')}
              {request.preferredTime && (
                <span className="ml-1.5 font-medium text-ink-500">{request.preferredTime}</span>
              )}
            </dd>
          </div>
          <div className="detail-row border-0 py-0">
            <dt className="detail-key">{t('provider.requests.location')}</dt>
            <dd className="detail-value">{location}</dd>
          </div>
          {request.additionalNotes && (
            <div className="detail-row border-0 py-0 sm:col-span-2">
              <dt className="detail-key">{t('provider.requestDetail.notes')}</dt>
              <dd className="detail-value whitespace-pre-wrap">{request.additionalNotes}</dd>
            </div>
          )}
          {request.attributeSnapshots?.map((a: any) => (
            <div key={a.id} className="detail-row border-0 py-0">
              <dt className="detail-key">{a.attributeName}</dt>
              <dd className="detail-value">{a.attributeValue}</dd>
            </div>
          ))}
        </dl>
      </Panel>

      <div className="mt-6 flex flex-wrap gap-2">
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
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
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
