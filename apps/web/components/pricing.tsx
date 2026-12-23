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
    <div className="mt-6 rounded-xl border border-ink-200 bg-surface p-5 shadow-xs">
      <p className="eyebrow-muted">{t(label)}</p>
      {mode !== 'DISCUSS' && offering?.basePrice != null && (
        <p className="mt-1.5 font-display text-3xl font-extrabold tabular tracking-tight text-ink-950">
          {money(offering.basePrice, offering.currency)}
          {offering?.priceType === 'HOURLY' ? ` · ${t('pricing.perHour')}` : ''}
          {offering?.priceType === 'PER_DAY' ? ` · ${t('pricing.perDay')}` : ''}
        </p>
      )}
      {offering?.availabilityNote && (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-800">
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

export function ProviderPriceSummary({ amount, currency }: { amount: number | string | null | undefined; currency?: string | null }) {
  const { t } = useI18n();
  const money = useMoneyLabel();
  const hasPrice = amount != null && Number.isFinite(Number(amount));
  return (
    <>
      <p className="text-2xs font-bold uppercase tracking-[0.16em] text-ink-400">{t('pricing.startingPrice')}</p>
      <p className="mt-1 text-sm font-semibold text-ink-700">
        {hasPrice ? t('pricing.fromAmount', { amount: money(amount, currency) }) : t('pricing.discuss')}
      </p>
    </>
  );
}
