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

function capitalizePart(part: string, isFirst: boolean): string {
  if (!part) return part;
  const upper = part.toUpperCase();
  if (ACRONYMS.has(upper)) return upper;
  if (/\d/.test(part) && /[A-Z]/.test(part)) return part;
  const body = part.slice(1);
  if (/[a-z]/.test(body) && /[A-Z]/.test(body)) return part;
  const lower = part.toLowerCase();
  const specialCase = SPECIAL_CASES.get(lower);
  if (specialCase) return specialCase;
  if (!isFirst && CONNECTORS.has(lower)) return lower;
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

function toTitleCase(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((word, index) => capitalizeWord(word, index === 0))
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
