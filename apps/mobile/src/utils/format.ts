import { DEFAULT_CURRENCY } from '@/src/constants/config';
import type {
  BookingStatus,
  QuoteStatus,
  ServiceRequestStatus,
  VerificationStatus,
} from '@/src/types/api';

/**
 * Normalize the invisible spaces Intl inserts (NBSP / narrow NBSP) so money
 * strings are byte-identical across JS engines and match the plain spaces
 * used in the translation catalog.
 */
function normalizeSpaces(value: string): string {
  return value.replace(/[\u00A0\u202F]/g, ' ');
}

function safeLocaleString(value: number, locales: string[], options?: Intl.NumberFormatOptions) {
  for (const locale of locales) {
    try {
      return value.toLocaleString(locale, options);
    } catch {
      // try next
    }
  }
  return String(value);
}

function safeDateFormat(date: Date, locales: string[], options: Intl.DateTimeFormatOptions) {
  for (const locale of locales) {
    try {
      return date.toLocaleDateString(locale, options);
    } catch {
      // try next
    }
  }
  return date.toISOString().slice(0, 10);
}

function safeTimeFormat(date: Date, locales: string[], options: Intl.DateTimeFormatOptions) {
  for (const locale of locales) {
    try {
      return date.toLocaleTimeString(locale, options);
    } catch {
      // try next
    }
  }
  return date.toISOString().slice(11, 16);
}

let formattingLocale: string | null = null;

/** Keep shared date/time helpers in sync with the language chosen in the app. */
export function setFormattingLocale(locale: string | null) {
  formattingLocale = locale;
}

function dateLocales(): string[] {
  return formattingLocale ? [formattingLocale, 'en-RW', 'en-US'] : ['en-RW', 'en-US'];
}

const CURRENCY_LOCALE: Record<string, string> = {
  RWF: 'en-RW', KES: 'en-KE', UGX: 'en-UG', TZS: 'en-TZ', BIF: 'fr-BI', CDF: 'fr-CD',
  NGN: 'en-NG', GHS: 'en-GH', ZAR: 'en-ZA', USD: 'en-US', GBP: 'en-GB', CAD: 'en-CA',
  EUR: 'en-IE', INR: 'en-IN', JPY: 'ja-JP', AUD: 'en-AU',
};

export function formatMoney(
  amount?: number | string | null,
  currency = DEFAULT_CURRENCY,
  fallback = 'Price on request',
): string {
  if (amount === null || amount === undefined || amount === '') return fallback;
  const value = typeof amount === 'number' ? amount : Number(amount);
  if (!Number.isFinite(value)) return fallback;
  const code = (currency || DEFAULT_CURRENCY).toUpperCase();
  const locale = CURRENCY_LOCALE[code] || 'en-US';
  try {
    // Always show the ISO code (RWF 12,500). Currency symbols for regional
    // currencies are short, ambiguous, and differ between JS engines, which
    // makes screenshots, support replies and cross-border prices unreliable.
    return normalizeSpaces(
      new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: code,
        currencyDisplay: 'code',
        maximumFractionDigits: 0,
      }).format(Math.round(value)),
    );
  } catch {
    return `${code} ${normalizeSpaces(safeLocaleString(Math.round(value), [locale, 'en-US']))}`;
  }
}

export function formatDate(value?: string | null, fallback = 'Not set'): string {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return safeDateFormat(date, dateLocales(), { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatTime(value?: string | null): string {
  if (!value) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : safeTimeFormat(date, dateLocales(), { hour: '2-digit', minute: '2-digit' });
  }
  return value;
}

export function humanize(value: string): string {
  return value
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

const requestLabels: Record<ServiceRequestStatus, string> = {
  OPEN: 'Open',
  QUOTED: 'Quotes received',
  NEGOTIATING: 'Negotiating',
  ACCEPTED: 'Accepted',
  BOOKED: 'Booked',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
};

const quoteLabels: Record<QuoteStatus, string> = {
  PENDING: 'Pending',
  ACCEPTED: 'Accepted',
  REJECTED: 'Rejected',
  EXPIRED: 'Expired',
  CANCELLED: 'Cancelled',
};

const bookingLabels: Record<BookingStatus, string> = {
  REQUESTED: 'Requested',
  QUOTED: 'Quoted',
  NEGOTIATING: 'Negotiating',
  ACCEPTED: 'Accepted',
  CONFIRMED: 'Confirmed',
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

const verificationLabels: Record<VerificationStatus, string> = {
  UNVERIFIED: 'Not verified',
  PENDING: 'Pending review',
  VERIFIED: 'Verified',
  REJECTED: 'Rejected',
  SUSPENDED: 'Suspended',
  EXPIRED: 'Expired',
};

export const statusLabel = {
  request: (status: string) => requestLabels[status as ServiceRequestStatus] ?? humanize(status),
  quote: (status: string) => quoteLabels[status as QuoteStatus] ?? humanize(status),
  booking: (status: string) => bookingLabels[status as BookingStatus] ?? humanize(status),
  verification: (status: string) => verificationLabels[status as VerificationStatus] ?? humanize(status),
};

export function truncate(value: string, max = 100): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

const DISPLAY_CONNECTORS = new Set([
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

const DISPLAY_ACRONYMS = new Set(['BII', 'RRA', 'MTN', 'NSSA', 'RSSB', 'RW', 'ID', 'URL', 'API', 'GPS', 'POS', 'VAT', 'TIN']);
const DISPLAY_SPECIAL_CASES = new Map([['localfinder', 'LocalFinder']]);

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

function capitalizePart(part: string, isFirst: boolean): string {
  if (!part) return part;
  const upper = part.toUpperCase();
  if (DISPLAY_ACRONYMS.has(upper)) return upper;
  if (/\d/.test(part) && /[A-Z]/.test(part)) return part;
  const body = part.slice(1);
  if (/[a-z]/.test(body) && /[A-Z]/.test(body)) return part;
  const lower = part.toLowerCase();
  const specialCase = DISPLAY_SPECIAL_CASES.get(lower);
  if (specialCase) return specialCase;
  if (!isFirst && DISPLAY_CONNECTORS.has(lower)) return lower;
  const [first, ...rest] = Array.from(lower);
  return `${first?.toUpperCase() ?? ''}${rest.join('')}`;
}

function capitalizeWord(word: string, isFirst: boolean): string {
  const parts = word.split(/([-'’/])/);
  let partIndex = 0;
  return parts
    .map((part) => {
      if (part === '-' || part === "'" || part === '’' || part === '/') return part;
      const capitalized = capitalizePart(part, isFirst && partIndex === 0);
      partIndex += 1;
      return capitalized;
    })
    .join('');
}

function displayText(value?: string | null): string {
  const normalized = normalizeDisplayWhitespace(value);
  if (!normalized || looksCaseSensitive(normalized) || hasMeaningfulInnerCase(normalized)) return normalized;
  return normalized
    .split(/\s+/)
    .filter(Boolean)
    .map((word, index) => capitalizeWord(word, index === 0))
    .join(' ');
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
  const words = normalizeDisplayWhitespace(value).split(' ').filter(Boolean);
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

/** The day on the phone's own calendar, as the server writes it: 2027-01-31. */
export function isoDate(day: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}
