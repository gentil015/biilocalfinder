'use client';

import { formatCurrency } from '@/lib/format';
import { useI18n } from '@/components/locale-provider';
import { useId, useState } from 'react';
import { Check, ChevronDown, Minus, Paperclip } from 'lucide-react';
import { ApiError, quotesApi } from '@/lib/api';
import { businessApi } from '@/lib/business-api';
import { DownloadPdf } from '@/components/business/booking-tools';
import { StatusBadge } from '@/components/status-badge';
import { MessageProviderButton } from '@/components/message-provider-button';
import { FieldLabel } from '@/components/ui/field-label';

export function QuoteThread({
  quote,
  viewerRole,
  onChanged,
  onAccepted,
}: {
  quote: any;
  viewerRole: 'CLIENT' | 'PROVIDER';
  onChanged: () => void;
  onAccepted?: (booking: any) => void;
}) {
  const { t, translateMessage: tr, formats } = useI18n();
  const [counterPrice, setCounterPrice] = useState('');
  const [counterMessage, setCounterMessage] = useState('');
  const [counterDate, setCounterDate] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const counterPriceId = useId();
  const counterDateId = useId();
  const counterMessageId = useId();

  const latestPendingRevision = [...(quote.revisions ?? [])]
    .reverse()
    .find((r: any) => r.status === 'PENDING');

  const terms: [string, string][] = [
    ...(quote.estimatedDuration ? ([[tr('Duration'), quote.estimatedDuration]] as [string, string][]) : []),
    ...(quote.proposedDate ? ([[tr('Proposed'), formats.date(quote.proposedDate)]] as [string, string][]) : []),
    ...(quote.expiresAt ? ([[tr('Expires'), formats.date(quote.expiresAt)]] as [string, string][]) : []),
  ];

  async function run(action: () => Promise<any>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      onChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  const waitingForMe = latestPendingRevision && latestPendingRevision.proposedBy !== viewerRole;
  const news =
    viewerRole !== 'PROVIDER'
      ? null
      : quote.status === 'PENDING' && !waitingForMe
        ? { tone: 'alert-info', text: 'Offer sent. We will tell you when the client answers.' }
        : quote.status === 'ACCEPTED'
          ? { tone: 'alert-success', text: 'The client accepted your offer. Open the booking to confirm it.' }
          : quote.status === 'REJECTED'
            ? { tone: 'alert-error', text: 'The client chose not to take this offer.' }
            : null;
  const lists = [
    { title: tr('Included'), items: quote.includedItems ?? [], icon: Check, tone: 'text-success-700' },
    { title: tr('Not included'), items: quote.excludedItems ?? [], icon: Minus, tone: 'text-ink-500' },
  ].filter((list) => list.items.length > 0);

  return (
    <article className="surface-card overflow-hidden">
      <header className="flex items-start justify-between gap-4 p-5">
        <div className="min-w-0">
          <h3 className="text-md font-semibold text-ink-700">
            {viewerRole === 'CLIENT' ? quote.provider?.businessName : tr('Your offer')}
          </h3>
          <p className="tabular mt-0.5 font-display text-h1 text-ink-950">{formatCurrency(quote.price, quote.currency)}</p>
        </div>
        <StatusBadge status={quote.status} />
      </header>

      <div className="space-y-5 px-5 pb-5">
        {news && <p className={`alert ${news.tone}`}>{tr(news.text)}</p>}
        {quote.description && <p className="wrap-anywhere max-w-prose whitespace-pre-line text-ink-800">{quote.description}</p>}

        {(terms.length > 0 || quote.materials) && (
          <dl className="flex flex-wrap gap-x-8 gap-y-3 text-md">
            {[...terms, ...(quote.materials ? [[tr('Materials'), quote.materials]] : [])].map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-ink-600">{label}</dt>
                <dd className="font-medium text-ink-950">{value}</dd>
              </div>
            ))}
          </dl>
        )}

        {/* What the price covers, in plain yes and no, so nobody argues later. */}
        {lists.length > 0 && (
          <div className="grid gap-5 border-t border-ink-200 pt-4 sm:grid-cols-2">
            {lists.map(({ title, items, icon: Icon, tone }) => (
              <div key={title}>
                <h4 className="text-sm font-semibold text-ink-950">{title}</h4>
                <ul className="mt-2 space-y-1.5 text-md text-ink-800">
                  {items.map((item: string, i: number) => (
                    <li key={i} className="flex gap-2">
                      <Icon className={`mt-1 h-4 w-4 shrink-0 ${tone}`} aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {quote.attachments?.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {quote.attachments.map((a: any) => (
              <a key={a.id} href={a.url} target="_blank" rel="noreferrer" className="chip-interactive max-w-full">
                <Paperclip className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{a.fileName ?? tr('Attachment')}</span>
              </a>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {viewerRole === 'CLIENT' && (
            <MessageProviderButton providerId={quote.providerId} requestId={quote.requestId} providerName={quote.provider?.businessName} label="Message" />
          )}
          <DownloadPdf label="Download as PDF" download={() => businessApi.quotePdf(quote.id)} />
        </div>

        {quote.revisions?.length > 0 && (
          <div className="border-t border-ink-200 pt-4">
            <h4 className="text-sm font-semibold text-ink-950">{tr('Price discussion')}</h4>
            <ol className="mt-1 divide-y divide-ink-200">
              {[...quote.revisions].reverse().map((rev: any) => (
                <li key={rev.id} className="flex items-start justify-between gap-3 py-3 text-md">
                  <div className="min-w-0">
                    <p className="text-ink-800">
                      {tr(rev.proposedBy === viewerRole ? 'You' : 'They')} {tr('proposed')}{' '}
                      <span className="tabular font-semibold text-ink-950">{formatCurrency(rev.price, quote.currency)}</span>
                      {rev.proposedDate && ` · ${formats.date(rev.proposedDate)}`}
                    </p>
                    {rev.message && <p className="wrap-anywhere mt-0.5 text-sm text-ink-600">{rev.message}</p>}
                  </div>
                  <StatusBadge status={rev.status} />
                </li>
              ))}
            </ol>
          </div>
        )}

        {error && (
          <div className="alert alert-error" role="alert">
            {tr(error)}
          </div>
        )}
      </div>

      {quote.status === 'PENDING' && (
        <div className="space-y-4 border-t border-ink-200 bg-ink-50 p-5">
          {waitingForMe && (
            <div>
              <p className="font-semibold text-ink-950">
                {tr('They want to change the price to')}{' '}
                <span className="tabular">{formatCurrency(latestPendingRevision.price, quote.currency)}</span>
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" disabled={busy} onClick={() => run(() => quotesApi.acceptRevision(latestPendingRevision.id))} className="btn-primary">
                  {tr('Accept this price')}
                </button>
                <button type="button" disabled={busy} onClick={() => run(() => quotesApi.rejectRevision(latestPendingRevision.id))} className="btn-secondary">
                  {tr('Keep my price')}
                </button>
              </div>
            </div>
          )}

          {viewerRole === 'CLIENT' && (
            <div className={waitingForMe ? 'border-t border-ink-200 pt-4' : ''}>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      const booking = await quotesApi.accept(quote.id);
                      onAccepted?.(booking);
                    })
                  }
                  className={waitingForMe ? 'btn-secondary' : 'btn-primary'}
                >
                  {tr('Accept offer')}
                </button>
                <button type="button" disabled={busy} onClick={() => run(() => quotesApi.reject(quote.id))} className="btn-ghost">
                  {tr('Decline')}
                </button>
              </div>
              <p className="mt-3 text-sm text-ink-600">
                {tr('Accepting books this provider at this price and closes the other offers. You pay the provider directly.')}
              </p>
            </div>
          )}

          <details className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 text-md font-semibold text-brand-700 [&::-webkit-details-marker]:hidden">
              {tr('Suggest a different price')}
              <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="mt-2 grid gap-4 sm:grid-cols-2">
              <div className="field">
                <FieldLabel htmlFor={counterPriceId} label={t('quote.priceWithCurrency', { currency: quote.currency })} required />
                <input
                  id={counterPriceId}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  className="tabular"
                  value={counterPrice}
                  onChange={(e) => setCounterPrice(e.target.value)}
                />
              </div>
              <div className="field">
                <FieldLabel htmlFor={counterDateId} label={tr('Proposed date')} optional />
                <input id={counterDateId} type="date" value={counterDate} onChange={(e) => setCounterDate(e.target.value)} />
              </div>
              <div className="field sm:col-span-2">
                <FieldLabel htmlFor={counterMessageId} label={tr('Message')} optional />
                <input id={counterMessageId} value={counterMessage} onChange={(e) => setCounterMessage(e.target.value)} />
              </div>
            </div>
            <button
              type="button"
              disabled={busy || !counterPrice}
              onClick={() =>
                run(() =>
                  quotesApi.proposeRevision(quote.id, {
                    price: Number(counterPrice),
                    message: counterMessage || undefined,
                    proposedDate: counterDate || undefined,
                  }),
                ).then(() => {
                  setCounterPrice('');
                  setCounterMessage('');
                  setCounterDate('');
                })
              }
              className="btn-secondary mt-4"
            >
              {tr('Send new price')}
            </button>
          </details>
        </div>
      )}
    </article>
  );
}
