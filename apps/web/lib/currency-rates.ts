'use client';

export type FxRates = {
  base: string;
  rates: Record<string, number>;
  fetchedAt: number;
};

const CACHE_KEY = 'bii.fx.rates.v1';
const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours
const memory: Record<string, FxRates> = {};

function now() { return Date.now(); }

function readCache(base: string): FxRates | null {
  const b = base.toUpperCase();
  if (memory[b] && now() - memory[b].fetchedAt < CACHE_TTL_MS) return memory[b];
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${CACHE_KEY}:${b}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FxRates;
    if (!parsed || parsed.base !== b || !parsed.rates || typeof parsed.fetchedAt !== 'number') return null;
    if (now() - parsed.fetchedAt > CACHE_TTL_MS) return null;
    memory[b] = parsed;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(value: FxRates) {
  memory[value.base] = value;
  if (typeof window === 'undefined') return;
  try { window.localStorage.setItem(`${CACHE_KEY}:${value.base}`, JSON.stringify(value)); } catch {}
}

export async function fetchFxRates(base: string, signal?: AbortSignal): Promise<FxRates | null> {
  const b = (base || 'USD').toUpperCase();
  const cached = readCache(b);
  if (cached) return cached;
  // Primary: open.er-api.com (free, no key). Fallback: frankfurter (limited currencies).
  const endpoints = [
    `https://open.er-api.com/v6/latest/${encodeURIComponent(b)}`,
    `https://api.frankfurter.app/latest?from=${encodeURIComponent(b)}`,
  ];
  for (const url of endpoints) {
    try {
      const res = await fetch(url, { signal, cache: 'no-store' });
      if (!res.ok) continue;
      const data: any = await res.json();
      const rates = data?.rates;
      if (rates && typeof rates === 'object') {
        const out: FxRates = { base: b, rates, fetchedAt: now() };
        writeCache(out);
        return out;
      }
    } catch {
      // try next
    }
  }
  return null;
}

export function convertAmount(amount: number, fromCurrency: string, toCurrency: string, ratesForBase?: FxRates | null): number | null {
  if (!Number.isFinite(amount)) return null;
  const from = (fromCurrency || '').toUpperCase();
  const to = (toCurrency || '').toUpperCase();
  if (!from || !to || from === to) return amount;
  const rates = ratesForBase;
  if (!rates || rates.base.toUpperCase() !== from) return null;
  const rate = rates.rates?.[to];
  if (typeof rate !== 'number' || !Number.isFinite(rate)) return null;
  return amount * rate;
}
