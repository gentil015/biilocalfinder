'use client';

import Link from '@/components/link';
import { useId, useState } from 'react';
import { Check, Minus } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { FieldLabel } from '@/components/ui/field-label';
import { ApiError, quotesApi, type OpenOffer } from '@/lib/api';
import { formatCurrency } from '@/lib/format';

const SENTENCES: Record<OpenOffer['state'], string> = {
  NEW: '{provider} can do it for {price}.',
  CHANGED: '{provider} changed the price to {price}.',
  ASKED: 'You asked {provider} for {price}. We will tell you here when they answer.',
  AGREED: '{provider} agreed to {price}.',
  KEPT: '{provider} did not lower the price. It is still {price}.',
};

export function useOfferSentence() {
  const { translateMessage: tr, formats } = useI18n();
  return (offer: OpenOffer) => {
    const dated = offer.state === 'NEW' && offer.proposedDate;
    return tr(dated ? '{provider} can do it for {price} on {date}.' : SENTENCES[offer.state])
      .replace('{price}', () => formatCurrency(offer.askedPrice ?? offer.price, offer.currency))
      .replace('{date}', () => (offer.proposedDate ? formats.date(offer.proposedDate) : ''))
      .replace('{provider}', () => offer.providerName);
  };
}

/** One offer inside the Help chat. The booking is made only by the client's own tap on Accept. */
export function OfferCard({
  offer,
  onAccepted,
  onChanged,
}: {
  offer: OpenOffer;
  onAccepted: (offer: OpenOffer, bookingId: string) => void;
  /** Reloads the offers. */
  onChanged: () => Promise<void>;
}) {
  const { translateMessage: tr } = useI18n();
  const priceId = useId();
  const [asking, setAsking] = useState(false);
  const [price, setPrice] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const amount = formatCurrency(offer.price, offer.currency);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
      // The offer may have changed or closed meanwhile: show how it stands now.
      await onChanged().catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  function accept() {
    return run(async () => {
      const booking = await quotesApi.accept(offer.id, offer.revisionId ?? undefined);
      onAccepted(offer, booking.id);
      await onChanged().catch(() => undefined);
    });
  }

  function askLower() {
    const wanted = Number(price);
    if (!(wanted > 0 && wanted < offer.price)) {
      setError('Write a price that is lower than this one.');
      return;
    }
    return run(async () => {
      // A new price from us answers the one they suggested.
      if (offer.revisionId) await quotesApi.rejectRevision(offer.revisionId);
      await quotesApi.proposeRevision(offer.id, { price: wanted });
      setAsking(false);
      setPrice('');
      await onChanged().catch(() => undefined);
    });
  }

  return (
    <article className="surface-card space-y-3 p-4" aria-label={`${offer.providerName}: ${amount}`}>
      <div>
        <p className="wrap-anywhere text-sm text-ink-600">{offer.requestTitle}</p>
        <p className="tabular font-display text-h2 text-ink-950">{amount}</p>
        <p className="wrap-anywhere text-sm font-semibold text-ink-800">
          {offer.providerName}
          {offer.estimatedDuration && <span className="font-normal text-ink-600"> · {offer.estimatedDuration}</span>}
        </p>
      </div>
      {offer.description && <p className="wrap-anywhere line-clamp-3 whitespace-pre-line text-sm text-ink-800">{offer.description}</p>}
      {(offer.includedItems.length > 0 || offer.excludedItems.length > 0) && (
        <ul className="space-y-1 text-sm text-ink-800">
          {offer.includedItems.map((item, i) => (
            <li key={`in-${i}`} className="flex gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-success-700" aria-label={tr('Included')} />
              <span className="wrap-anywhere">{item}</span>
            </li>
          ))}
          {offer.excludedItems.map((item, i) => (
            <li key={`out-${i}`} className="flex gap-2 text-ink-600">
              <Minus className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="wrap-anywhere">{tr('Not included')}: {item}</span>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="alert alert-error" role="alert">{tr(error)}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => void accept()} className="btn-primary">
          {tr('Accept')} {amount}
        </button>
        {offer.state !== 'ASKED' && !asking && (
          <button type="button" disabled={busy} onClick={() => setAsking(true)} className="btn-secondary">
            {tr('Ask for a lower price')}
          </button>
        )}
      </div>
      {asking && offer.state !== 'ASKED' && (
        <form
          className="space-y-2"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void askLower();
          }}
        >
          <FieldLabel htmlFor={priceId} label={`${tr('Your price')} (${offer.currency})`} required />
          <input
            id={priceId}
            type="number"
            inputMode="numeric"
            min={1}
            autoFocus
            className="tabular"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy || !price} className="btn-primary btn-sm">{tr('Send new price')}</button>
            <button type="button" disabled={busy} onClick={() => { setAsking(false); setError(null); }} className="btn-secondary btn-sm">{tr('Cancel')}</button>
          </div>
        </form>
      )}
      <p className="text-sm text-ink-600">
        {tr('Accepting books this provider at this price and closes the other offers. You pay the provider directly.')}
      </p>
      <Link href={`/requests/${offer.requestId}`} className="text-link text-sm">{tr('See the full offer')}</Link>
    </article>
  );
}
