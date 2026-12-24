'use client';

import Link from 'next/link';
import { useI18n } from '@/components/locale-provider';
import { useCurrency } from '@/components/currency-provider';
import { formatCurrency } from '@/lib/format';

export type SimplePricingMode = 'FIXED' | 'STARTING_FROM' | 'DISCUSS';

export function resolvePricingMode(offering: any): SimplePricingMode {
  if (offering?.pricingMode === 'FIXED' || offering?.pricingMode === 'STARTING_FROM' || offering?.pricingMode === 'DISCUSS') {
    return offering.pricingMode;
  }
  if (offering?.priceType === 'STARTING_FROM') return 'STARTING_FROM';
  if (offering?.priceType === 'CUSTOM_QUOTE' || offering?.basePrice == null) return 'DISCUSS';
  return 'FIXED';
}

/**
 * Formats a money amount for display.
 * - Converts to the user's resolved display currency when FX rates are available.
 * - Falls back to the original amount+currency if conversion isn't possible.
 */
export function useMoneyLabel() {
  const { displayCurrency } = useI18n();
  const currencyCtx = useCurrency();

  return (amount: unknown, currency?: string | null, _locale?: string) => {
    const from = (currency || displayCurrency || 'RWF').toUpperCase();
    return currencyCtx.formatMoney(amount, from, { maximumFractionDigits: 0 });
  };
}

export function MoneyLabel({ amount, currency }: { amount: unknown; currency?: string | null }) {
  const money = useMoneyLabel();
  return <>{money(amount, currency)}</>;
}

export function OfferingPriceLabel({ offering }: { offering: any }) {
  const { t } = useI18n();
  const money = useMoneyLabel();
  const mode = resolvePricingMode(offering);
  if (mode === 'DISCUSS' || offering?.basePrice == null) return <>{t('pricing.discuss')}</>;
  const amount = money(offering.basePrice, offering.currency);
  const suffix =
    offering?.priceType === 'HOURLY'
      ? t('pricing.perHour')
      : offering?.priceType === 'PER_DAY'
        ? t('pricing.perDay')
        : '';
  if (mode === 'STARTING_FROM') return <>{t('pricing.fromAmount', { amount })}{suffix ? ` · ${suffix}` : ''}</>;
  return <>{amount}{suffix ? ` · ${suffix}` : ''}</>;
}

export function OfferingPricingBadge({ offering }: { offering: any }) {
  const { t } = useI18n();
  const mode = resolvePricingMode(offering);
  const key = mode === 'DISCUSS' ? 'pricing.discuss' : mode === 'STARTING_FROM' ? 'pricing.startingPrice' : 'pricing.fixedPrice';
  return <>{t(key)}</>;
}

export function ServicePricePanel({ offering }: { offering: any }) {
  const { t } = useI18n();
  const money = useMoneyLabel();
  const mode = resolvePricingMode(offering);
  const label = mode === 'DISCUSS' ? 'pricing.discuss' : mode === 'STARTING_FROM' ? 'pricing.startingPrice' : 'pricing.fixedPrice';
  return (
    <div>
      <p className="text-md text-ink-600">{t(label)}</p>
      {mode !== 'DISCUSS' && offering?.basePrice != null && (
        <p className="tabular mt-0.5 font-display text-h1 text-ink-950">
          {money(offering.basePrice, offering.currency)}
          {offering?.priceType === 'HOURLY' ? ` · ${t('pricing.perHour')}` : ''}
          {offering?.priceType === 'PER_DAY' ? ` · ${t('pricing.perDay')}` : ''}
        </p>
      )}
      {offering?.availabilityNote && (
        <p className="mt-2 text-md text-ink-700">
          {offering.availabilityNote}
        </p>
      )}
    </div>
  );
}

export function RequestServiceLink({ href, className }: { href: string; className?: string }) {
  const { t } = useI18n();
  return (
    <Link href={href} className={className}>
      {t('pricing.requestService')}
    </Link>
  );
}

export function FreeNote() {
  const { translateMessage: tr } = useI18n();
  return <p className="mt-3 text-md text-ink-700">{tr('Asking is free. Nothing is booked until you accept an offer, and you pay the provider directly.')}</p>;
}

/** Photos of this service; one large, the rest beside it. */
export function ServicePhotos({ images, name }: { images: { id?: string; url: string }[]; name: string }) {
  const { translateMessage: tr } = useI18n();
  if (images.length === 0) return null;
  return (
    <ul className="mt-6 grid grid-cols-3 gap-2">
      {images.slice(0, 7).map((image, index) => (
        <li key={image.id ?? image.url} className={index === 0 ? 'col-span-3 aspect-[16/9]' : 'aspect-square'}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image.url} alt={`${name}, ${tr('photo')} ${index + 1}`} loading={index === 0 ? 'eager' : 'lazy'} decoding="async" className="h-full w-full rounded-lg bg-ink-100 object-cover" />
        </li>
      ))}
    </ul>
  );
}
