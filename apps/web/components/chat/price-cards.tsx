'use client';

import { useState } from 'react';
import { CalendarDays, MapPin } from 'lucide-react';
import Link from '@/components/link';
import { bookingStatusMeta } from '@/components/booking-flow';
import { useI18n } from '@/components/locale-provider';
import { useMoneyLabel } from '@/components/pricing';
import { FieldLabel } from '@/components/ui/field-label';
import { OFFER_LABELS, type OfferStatus } from '@/lib/offer-status';

/** When and where: part of every price, so nobody has to scroll back for it. */
function WhenAndWhere({ date, place }: { date?: string | null; place?: string | null }) {
  const { translateMessage: tr, formats } = useI18n();
  if (!date && !place) return null;
  return (
    <dl className="mt-3 space-y-1.5 text-sm text-ink-900">
      {date && (
        <div className="flex items-start gap-2">
          <dt><CalendarDays className="mt-0.5 h-4 w-4 text-ink-600" aria-hidden="true" /><span className="sr-only">{tr('Date')}</span></dt>
          <dd>{formats.date(date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</dd>
        </div>
      )}
      {place && (
        <div className="flex items-start gap-2">
          <dt><MapPin className="mt-0.5 h-4 w-4 text-ink-600" aria-hidden="true" /><span className="sr-only">{tr('Place')}</span></dt>
          <dd className="wrap-anywhere">{place}</dd>
        </div>
      )}
    </dl>
  );
}

export function PriceOfferCard({
  message,
  status,
  canAccept,
  canSuggest,
  busy,
  onAccept,
  onSuggest,
}: {
  message: any;
  status: OfferStatus;
  canAccept: boolean;
  canSuggest: boolean;
  busy: boolean;
  onAccept: () => void;
  onSuggest: (price: string, note: string) => void;
}) {
  const { t, translateMessage: tr } = useI18n();
  const money = useMoneyLabel();
  const [suggesting, setSuggesting] = useState(false);
  const [price, setPrice] = useState('');
  const [note, setNote] = useState('');
  const revision = message.quoteRevision;
  const quote = message.quote;
  const priceValue = revision?.price ?? quote?.price;
  const currency = quote?.currency ?? null;
  const conditions = revision?.message || quote?.description || '';

  return (
    <div className="w-full max-w-sm rounded-lg border border-brand-200 bg-surface p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="label">{t('pricing.servicePriceOffer')}</p>
        <span className={`rounded-full px-2.5 py-0.5 text-sm font-semibold ${status === 'WAITING' ? 'bg-sun text-home-night' : status === 'ACCEPTED' ? 'bg-success-50 text-success-700' : 'bg-ink-100 text-ink-700'}`}>
          {tr(OFFER_LABELS[status])}
        </span>
      </div>
      <p className="mt-1.5 font-display text-2xl font-bold tabular text-ink-950">
        {priceValue != null ? money(priceValue, currency) : t('pricing.priceUnavailable')}
      </p>
      <WhenAndWhere date={revision?.proposedDate ?? quote?.proposedDate} place={quote?.place} />
      {conditions && <p className="wrap-anywhere mt-2 whitespace-pre-line text-sm text-ink-600">{conditions}</p>}
      {(canAccept || canSuggest) && (
        <div className="mt-3 space-y-3 border-t border-ink-200 pt-3">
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
  place,
  booking,
  busy,
  onConfirm,
}: {
  agreement: any;
  place?: string | null;
  /** Only on the newest booking card, so one chat never shows two different states. */
  booking: { id: string; status: string; scheduledAt?: string | null } | null;
  busy: boolean;
  onConfirm: () => void;
}) {
  const { t } = useI18n();
  const { translateMessage: tr } = useI18n();
  const money = useMoneyLabel();
  const cancelled = booking?.status === 'CANCELLED';
  return (
    <div className={`w-full max-w-sm rounded-lg border p-4 shadow-xs ${cancelled ? 'border-ink-200 bg-ink-50' : 'border-success-200 bg-success-50'}`}>
      <p className={`label ${cancelled ? 'text-ink-700' : 'text-success-700'}`}>
        {booking && booking.status !== 'ACCEPTED' ? t(bookingStatusMeta(booking.status).label) : t('pricing.priceAgreed')}
      </p>
      <p className="mt-1.5 text-sm font-semibold text-ink-600">{t('pricing.finalAmount')}</p>
      <p className="font-display text-2xl font-bold tabular text-ink-950">
        {money(agreement?.finalPrice, agreement?.currency)}
      </p>
      <WhenAndWhere date={booking?.scheduledAt} place={place} />
      {agreement?.conditions && (
        <p className="wrap-anywhere mt-2 whitespace-pre-line text-sm text-ink-600">{agreement.conditions}</p>
      )}
      {booking && (
        <div className="mt-3 flex flex-wrap gap-2">
          {booking.status === 'ACCEPTED' && (
            <button type="button" disabled={busy} onClick={onConfirm} className="btn-primary btn-sm">
              {t('pricing.confirmBooking')}
            </button>
          )}
          <Link href={`/bookings/${booking.id}`} className="btn-secondary btn-sm">{tr('Open booking')}</Link>
        </div>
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
