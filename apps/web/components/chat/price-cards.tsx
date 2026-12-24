'use client';

import { useState } from 'react';
import { useI18n } from '@/components/locale-provider';
import { useMoneyLabel } from '@/components/pricing';
import { FieldLabel } from '@/components/ui/field-label';

export function PriceOfferCard({
  message,
  canAccept,
  canSuggest,
  busy,
  onAccept,
  onSuggest,
}: {
  message: any;
  canAccept: boolean;
  canSuggest: boolean;
  busy: boolean;
  onAccept: () => void;
  onSuggest: (price: string, note: string) => void;
}) {
  const { t } = useI18n();
  const money = useMoneyLabel();
  const [suggesting, setSuggesting] = useState(false);
  const [price, setPrice] = useState('');
  const [note, setNote] = useState('');
  const revision = message.quoteRevision;
  const quote = message.quote;
  const priceValue = revision?.price ?? quote?.price;
  const currency = quote?.currency ?? null;
  const conditions = revision?.message || quote?.description || t('pricing.noConditions');

  return (
    <div className="w-full max-w-sm rounded-2xl border border-brand-200 bg-surface p-4 shadow-xs">
      <p className="eyebrow-muted">{t('pricing.servicePriceOffer')}</p>
      <p className="mt-1.5 font-display text-2xl font-extrabold tabular tracking-tight text-ink-950">
        {priceValue != null ? money(priceValue, currency) : t('pricing.priceUnavailable')}
      </p>
      <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-ink-600">{conditions}</p>
      {(canAccept || canSuggest) && (
        <div className="mt-3 space-y-3 border-t border-ink-100 pt-3">
          <div className="flex flex-wrap gap-2">
            {canAccept && (
              <button type="button" disabled={busy} onClick={onAccept} className="btn-primary btn-sm">
                {t('pricing.acceptPrice')}
              </button>
            )}
            {canSuggest && (
              <button type="button" disabled={busy} onClick={() => setSuggesting((open) => !open)} className="btn-secondary btn-sm">
                {t('pricing.suggestAnotherPrice')}
              </button>
            )}
          </div>
          {canSuggest && suggesting && (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                onSuggest(price, note);
                setPrice('');
                setNote('');
                setSuggesting(false);
              }}
            >
              <FieldLabel
                htmlFor={`offer-price-${message.id}`}
                label={t('pricing.yourPrice')}
                required
              />
              <input
                id={`offer-price-${message.id}`}
                type="number"
                min={0}
                required
                placeholder={t('pricing.yourPrice')}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
              <FieldLabel
                htmlFor={`offer-note-${message.id}`}
                label={t('pricing.conditions')}
                optional
              />
              <textarea
                id={`offer-note-${message.id}`}
                rows={2}
                placeholder={t('pricing.conditions')}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <button type="submit" disabled={busy} className="btn-primary btn-sm w-full">
                {t('pricing.sendSuggestion')}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

export function PriceAgreementCard({
  agreement,
  confirmed,
  canConfirm,
  busy,
  onConfirm,
}: {
  agreement: any;
  confirmed: boolean;
  canConfirm: boolean;
  busy: boolean;
  onConfirm: () => void;
}) {
  const { t } = useI18n();
  const money = useMoneyLabel();
  return (
    <div className="w-full max-w-sm rounded-2xl border border-success-200 bg-success-50 p-4 shadow-xs">
      <p className="eyebrow-muted text-success-700">{confirmed ? t('pricing.bookingConfirmed') : t('pricing.priceAgreed')}</p>
      <p className="mt-1.5 text-xs font-semibold text-ink-500">{t('pricing.finalAmount')}</p>
      <p className="font-display text-2xl font-extrabold tabular tracking-tight text-ink-950">
        {money(agreement?.finalPrice, agreement?.currency)}
      </p>
      <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-ink-600">
        {agreement?.conditions || t('pricing.noConditions')}
      </p>
      {canConfirm && !confirmed && (
        <button type="button" disabled={busy} onClick={onConfirm} className="btn-primary btn-sm mt-3 w-full">
          {t('pricing.confirmBooking')}
        </button>
      )}
    </div>
  );
}

export function agreementFromMessage(message: any) {
  if (message.agreement) return message.agreement;
  if (message.quote) {
    return {
      finalPrice: message.quote.price,
      currency: message.quote.currency,
      conditions: message.quote.description,
    };
  }
  return null;
}
