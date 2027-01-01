const CONNECTORS = new Set([
  'a',
  'an',
  'and',
  'as',
  'at',
  'but',
  'by',
  'for',
  'from',
  'in',
  'of',
  'on',
  'or',
  'the',
  'to',
  'via',
  'with',
  'de',
  'del',
  'der',
  'des',
  'du',
  'la',
  'le',
  'les',
  'van',
  'von',
]);

const ACRONYMS = new Set(['BII', 'RRA', 'MTN', 'NSSA', 'RSSB', 'RW', 'ID', 'URL', 'API', 'GPS', 'POS', 'VAT', 'TIN']);
const SPECIAL_CASES = new Map([['localfinder', 'LocalFinder']]);

export function normalizeDisplayWhitespace(value?: string | null): string {
  if (value == null) return '';
  return String(value).replace(/[\u00a0\s]+/gu, ' ').trim();
}

function looksCaseSensitive(value: string): boolean {
  return (
    value.includes('@') ||
    /^(https?:\/\/|www\.|\/)/i.test(value) ||
    /^[a-z][a-z\d+.-]*:/i.test(value) ||
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value) ||
    /^[A-Za-z0-9_-]{24,}$/.test(value) ||
    /^[+()\d][\d\s()+.-]*$/.test(value)
  );
}

function hasMeaningfulInnerCase(value: string): boolean {
  return value.split(/\s+/).some((word) => {
    const body = word.slice(1);
    return /[a-z]/.test(body) && /[A-Z]/.test(body);
  });
}

function capitalizePart(part: string, isFirst: boolean, keepCapitals: boolean): string {
  if (!part) return part;
  const upper = part.toUpperCase();
  if (ACRONYMS.has(upper)) return upper;
  if (/\d/.test(part) && /[A-Z]/.test(part)) return part;
  // Short capitals among other words are meant: "KD & Co", "DJ Eric".
  if (keepCapitals && part.length <= 4 && part === upper) return part;
  const body = part.slice(1);
  if (/[a-z]/.test(body) && /[A-Z]/.test(body)) return part;
  const lower = part.toLowerCase();
  const specialCase = SPECIAL_CASES.get(lower);
  if (specialCase) return specialCase;
  if (!isFirst && CONNECTORS.has(lower)) return lower;
  const [first, ...rest] = Array.from(lower);
  return `${first?.toUpperCase() ?? ''}${rest.join('')}`;
}

function capitalizeWord(word: string, isFirst: boolean, keepCapitals: boolean): string {
  const parts = word.split(/([-'’/])/);
  let partIndex = 0;
  return parts
    .map((part) => {
      if (part === '-' || part === "'" || part === '’' || part === '/') return part;
      const capitalized = capitalizePart(part, isFirst && partIndex === 0, keepCapitals);
      partIndex += 1;
      return capitalized;
    })
    .join('');
}

function toTitleCase(value: string): string {
  const keepCapitals = /[a-z]/.test(value);
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((word, index) => capitalizeWord(word, index === 0, keepCapitals))
    .join(' ');
}

function displayText(value?: string | null): string {
  const normalized = normalizeDisplayWhitespace(value);
  if (!normalized || looksCaseSensitive(normalized) || hasMeaningfulInnerCase(normalized)) return normalized;
  return toTitleCase(normalized);
}

export function formatDisplayName(value?: string | null): string {
  return displayText(value);
}

export function formatBusinessName(value?: string | null): string {
  return displayText(value);
}

export function formatServiceTitle(value?: string | null): string {
  return displayText(value);
}

export function formatCategoryName(value?: string | null): string {
  return displayText(value);
}

export function formatAddress(value?: string | null): string {
  return displayText(value);
}

export function formatInitials(value?: string | null): string {
  const words = normalizeDisplayWhitespace(value)
    .split(' ')
    .filter(Boolean);
  if (!words.length) return '?';
  return words
    .slice(0, 2)
    .map((word) => Array.from(word)[0]?.toLocaleUpperCase() ?? '')
    .join('') || '?';
}

export function formatRating(value?: number | string | null): string {
  const numeric = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(numeric) ? numeric.toFixed(1) : '—';
}

export function formatDateLabel(
  value?: string | Date | null,
  locale = 'en-RW',
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' },
): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return normalizeDisplayWhitespace(String(value)) || '—';
  try {
    return new Intl.DateTimeFormat(locale, options).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-RW', options).format(date);
  }
}

// ---- Currency/number formatting (global expansion) ----

export type CurrencyCode = string;

export const DEFAULT_LOCALE = 'en-RW';
export const DEFAULT_CURRENCY = 'RWF';

const CURRENCY_LOCALE_MAP: Record<string, string> = {
  RWF: 'en-RW', KES: 'en-KE', UGX: 'en-UG', TZS: 'en-TZ', BIF: 'fr-BI', CDF: 'fr-CD',
  NGN: 'en-NG', GHS: 'en-GH', ZAR: 'en-ZA', USD: 'en-US', GBP: 'en-GB', CAD: 'en-CA',
  EUR: 'en-IE', INR: 'en-IN', JPY: 'ja-JP', AUD: 'en-AU',
};

const COUNTRY_LOCALE_MAP: Record<string, string> = {
  RW: 'en-RW', KE: 'en-KE', UG: 'en-UG', TZ: 'en-TZ', BI: 'fr-BI', CD: 'fr-CD',
  NG: 'en-NG', GH: 'en-GH', ZA: 'en-ZA', US: 'en-US', GB: 'en-GB', CA: 'en-CA',
  FR: 'fr-FR', DE: 'de-DE', IN: 'en-IN', JP: 'ja-JP', AU: 'en-AU',
};

const COUNTRY_CURRENCY_MAP: Record<string, string> = {
  RW: 'RWF', KE: 'KES', UG: 'UGX', TZ: 'TZS', BI: 'BIF', CD: 'CDF', NG: 'NGN',
  GH: 'GHS', ZA: 'ZAR', US: 'USD', GB: 'GBP', CA: 'CAD', FR: 'EUR', DE: 'EUR',
  IN: 'INR', JP: 'JPY', AU: 'AUD',
};

export function defaultLocaleForCurrency(currencyCode?: string | null): string {
  const c = (currencyCode || DEFAULT_CURRENCY).toUpperCase();
  return CURRENCY_LOCALE_MAP[c] || 'en-US';
}

export function localeForCountry(countryCode?: string | null, fallback = 'en-US') {
  const c = (countryCode || '').toUpperCase();
  return COUNTRY_LOCALE_MAP[c] || fallback;
}

export function currencyForCountry(countryCode?: string | null): string {
  const c = (countryCode || '').toUpperCase();
  return COUNTRY_CURRENCY_MAP[c] || '';
}

export function countryFromLocaleTag(tag?: string | null): string | null {
  if (!tag) return null;
  const parts = String(tag).replace('_', '-').split('-');
  // e.g. en-RW, rw-RW, fr-CA
  for (let i = parts.length - 1; i >= 1; i--) {
    const part = parts[i];
    if (part.length === 2) return part.toUpperCase();
  }
  return null;
}

export function detectClientCountryCode(): string | null {
  if (typeof navigator === 'undefined') return null;
  // Timezone first: it says where the device is. The language tag only says how
  // it is set up, and phones across Africa ship as en-US, which showed people
  // in Kigali prices in dollars.
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const tzCountry: Record<string, string> = {
      'Africa/Kigali': 'RW', 'Africa/Nairobi': 'KE', 'Africa/Kampala': 'UG', 'Africa/Dar_es_Salaam': 'TZ',
      'Africa/Bujumbura': 'BI', 'Africa/Kinshasa': 'CD', 'Africa/Lubumbashi': 'CD', 'Africa/Lagos': 'NG',
      'Africa/Accra': 'GH', 'Africa/Johannesburg': 'ZA', 'Europe/London': 'GB', 'Europe/Paris': 'FR',
      'Europe/Berlin': 'DE', 'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US',
      'America/Los_Angeles': 'US', 'America/Toronto': 'CA', 'Asia/Kolkata': 'IN', 'Asia/Tokyo': 'JP',
      'Australia/Sydney': 'AU',
    };
    if (tzCountry[tz]) return tzCountry[tz];
  } catch {}
  const candidates = [...(navigator.languages ?? []), navigator.language].filter(Boolean) as string[];
  for (const tag of candidates) {
    const country = countryFromLocaleTag(tag);
    if (country && COUNTRY_CURRENCY_MAP[country]) return country;
  }
  return null;
}

export function resolveDisplayCurrency(options?: {
  preferredCurrency?: string | null;
  userCountryCode?: string | null;
  detectedCountryCode?: string | null;
  fallbackCurrency?: string | null;
}): string {
  const preferred = options?.preferredCurrency?.trim().toUpperCase();
  if (preferred && /^[A-Z]{3}$/.test(preferred)) return preferred;
  const fromUserCountry = currencyForCountry(options?.userCountryCode);
  if (fromUserCountry) return fromUserCountry;
  const fromDetected = currencyForCountry(options?.detectedCountryCode);
  if (fromDetected) return fromDetected;
  const fallback = options?.fallbackCurrency?.trim().toUpperCase();
  if (fallback && /^[A-Z]{3}$/.test(fallback)) return fallback;
  return DEFAULT_CURRENCY;
}

function safeNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'number' ? value : Number(String(value).replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

export function formatNumber(value: unknown, locale = DEFAULT_LOCALE, options?: Intl.NumberFormatOptions): string {
  const n = safeNumber(value);
  if (n == null) return '';
  return new Intl.NumberFormat(locale, options).format(n);
}

export function formatDecimal(value: unknown, locale = DEFAULT_LOCALE, fractionDigits = 2): string {
  return formatNumber(value, locale, { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits });
}

export function formatPercent(value: unknown, locale = DEFAULT_LOCALE, fractionDigits = 0): string {
  const n = safeNumber(value);
  if (n == null) return '';
  return new Intl.NumberFormat(locale, { style: 'percent', minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits }).format(n);
}

export function formatCompactNumber(value: unknown, locale = DEFAULT_LOCALE): string {
  return formatNumber(value, locale, { notation: 'compact', maximumFractionDigits: 1 });
}

export function formatCurrency(
  amount: unknown,
  currencyCode?: string | null,
  locale?: string,
  options?: Intl.NumberFormatOptions,
): string {
  const n = safeNumber(amount);
  if (n == null) return '';
  const currency = (currencyCode || DEFAULT_CURRENCY).toUpperCase();
  const loc = locale || defaultLocaleForCurrency(currency);
  try {
    // "RF" and similar local symbols mean little to visitors, and the product
    // talks about RWF everywhere else, so only world-known symbols are used.
    const currencyDisplay = ['USD', 'EUR', 'GBP', 'JPY', 'INR'].includes(currency) ? 'symbol' : 'code';
    // Nobody quotes cents on whole amounts: "RWF 45,000", not "RWF 45,000.00".
    const digits = Number.isInteger(n) ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {};
    return new Intl.NumberFormat(loc, { style: 'currency', currency, currencyDisplay, ...digits, ...options }).format(n);
  } catch {
    return `${currency} ${formatNumber(n, loc, { maximumFractionDigits: 2 })}`;
  }
}
