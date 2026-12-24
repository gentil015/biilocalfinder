'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useI18n } from '@/components/locale-provider';
import { convertAmount, fetchFxRates, type FxRates } from '@/lib/currency-rates';
import { formatCurrency } from '@/lib/format';

type CurrencyContextValue = {
  displayCurrency: string;
  convert: (amount: number, fromCurrency?: string | null) => number | null;
  formatMoney: (amount: unknown, fromCurrency?: string | null, options?: Intl.NumberFormatOptions) => string;
  ratesStatus: 'idle' | 'loading' | 'ready' | 'error';
};

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'number' ? value : Number(String(value).replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const { displayCurrency } = useI18n();
  const [rates, setRates] = useState<FxRates | null>(null);
  const [ratesStatus, setRatesStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');

  // Slow connections should not pay for exchange rates nobody will see.
  const needsRates = displayCurrency !== 'RWF';
  useEffect(() => {
    if (!needsRates) return;
    let cancelled = false;
    const ctrl = new AbortController();
    setRatesStatus('loading');
    fetchFxRates('USD', ctrl.signal)
      .then((r) => {
        if (cancelled) return;
        setRates(r);
        setRatesStatus(r ? 'ready' : 'error');
      })
      .catch(() => {
        if (cancelled) return;
        setRatesStatus('error');
      });
    return () => {
      cancelled = true;
      ctrl.abort();
    };
  }, [needsRates]);

  const value = useMemo<CurrencyContextValue>(() => {
    // We fetch rates with USD base. To convert FROM X TO displayCurrency:
    // amountUSD = amount / rate[X]; amountDisplay = amountUSD * rate[displayCurrency]
    const convert = (amount: number, fromCurrency?: string | null): number | null => {
      if (!Number.isFinite(amount)) return null;
      const from = (fromCurrency || displayCurrency || 'RWF').toUpperCase();
      const to = (displayCurrency || 'RWF').toUpperCase();
      if (from === to) return amount;
      if (!rates || rates.base !== 'USD') return null;
      const fromRate = from === 'USD' ? 1 : rates.rates?.[from];
      const toRate = to === 'USD' ? 1 : rates.rates?.[to];
      if (typeof fromRate !== 'number' || typeof toRate !== 'number' || fromRate === 0) return null;
      return (amount / fromRate) * toRate;
    };

    const formatMoney = (amount: unknown, fromCurrency?: string | null, options?: Intl.NumberFormatOptions): string => {
      const n = toNumber(amount);
      if (n == null) return '';
      const from = (fromCurrency || displayCurrency || 'RWF').toUpperCase();
      const to = (displayCurrency || from || 'RWF').toUpperCase();
      const converted = convert(n, from);
      if (converted != null) {
        const text = formatCurrency(converted, to, undefined, options);
        // A converted price is an estimate; the provider is paid in their own
        // currency, so never present it as the exact amount.
        return from === to ? text : `≈ ${text}`;
      }
      // Fallback: show original currency if we can't convert (no misleading symbol).
      return formatCurrency(n, from, undefined, options);
    };

    return { displayCurrency, convert, formatMoney, ratesStatus };
  }, [displayCurrency, rates, ratesStatus]);

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error('useCurrency must be used inside <CurrencyProvider>');
  return ctx;
}
