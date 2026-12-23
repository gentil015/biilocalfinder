import { formatCurrency } from './format';
export type MarketplaceCategory = {
  slug: string;
  name: string;
  hint: string;
  image: string;
  query: string;
};

const CLOUDINARY_BASE = 'https://res.cloudinary.com/hwm4as8a/image/upload/f_auto,q_auto';

/** Remote category artwork. */
export const MARKETPLACE_CATEGORY_IMAGES = {
  cleaning: `${CLOUDINARY_BASE}/v1796914250/file_00000000fc5c82118cdbe1e13e01ef04.png`,
  plumbing: `${CLOUDINARY_BASE}/v1796914265/file_00000000e1608211a647fc97c577a691.png`,
  electrical: `${CLOUDINARY_BASE}/v1796914265/file_000000004824821188edafd2116c38a3.png`,
  painting: `${CLOUDINARY_BASE}/v1796425140/painting.png`,
  events: `${CLOUDINARY_BASE}/v1796425129/events.png`,
} as const;

/** Hero / marketing artwork. */
export const MARKETPLACE_HERO_IMAGE = `${CLOUDINARY_BASE}/v1796915656/file_00000000610c8211aefbb13d0fcc7566.png`;
export const MARKETPLACE_NOT_FOUND_IMAGE = `${CLOUDINARY_BASE}/v1796915658/file_00000000199882119582dd79f21bcd96.png`;
/** Generic service artwork used when no provider/category-specific image is available. */
export const MARKETPLACE_SERVICE_DEFAULT_IMAGE = `${CLOUDINARY_BASE}/v1796915661/file_0000000087e8821187538c3a3640490b.png`;

export const MARKETPLACE_CATEGORIES: MarketplaceCategory[] = [
  {
    slug: 'cleaning',
    name: 'Cleaning',
    hint: 'Homes and offices',
    image: MARKETPLACE_CATEGORY_IMAGES.cleaning,
    query: 'cleaning',
  },
  {
    slug: 'plumbing',
    name: 'Plumbing',
    hint: 'Leaks and fittings',
    image: MARKETPLACE_CATEGORY_IMAGES.plumbing,
    query: 'plumbing',
  },
  {
    slug: 'electrical',
    name: 'Electrical',
    hint: 'Wiring and repairs',
    image: MARKETPLACE_CATEGORY_IMAGES.electrical,
    query: 'electrical',
  },
  {
    slug: 'painting',
    name: 'Painting',
    hint: 'Interior and exterior',
    image: MARKETPLACE_CATEGORY_IMAGES.painting,
    query: 'painting',
  },
  {
    slug: 'events',
    name: 'Events',
    hint: 'Planning and decor',
    image: MARKETPLACE_CATEGORY_IMAGES.events,
    query: 'events',
  },
];

const IMAGE_KEYWORDS: Array<{ match: string[]; image: string }> = [
  { match: ['clean'], image: MARKETPLACE_CATEGORY_IMAGES.cleaning },
  { match: ['plumb', 'pipe', 'water heater', 'leak'], image: MARKETPLACE_CATEGORY_IMAGES.plumbing },
  { match: ['electric', 'wiring', 'solar', 'cctv'], image: MARKETPLACE_CATEGORY_IMAGES.electrical },
  { match: ['paint', 'decor'], image: MARKETPLACE_CATEGORY_IMAGES.painting },
  { match: ['event', 'wedding', 'party', 'photo', 'dj', 'cater'], image: MARKETPLACE_CATEGORY_IMAGES.events },
];

export function categoryImageForText(text?: string | null): string {
  const value = (text ?? '').toLowerCase();
  const match = IMAGE_KEYWORDS.find((entry) => entry.match.some((keyword) => value.includes(keyword)));
  return match?.image ?? MARKETPLACE_SERVICE_DEFAULT_IMAGE;
}

export function formatMoney(value: number | null | undefined, currency?: string | null, locale?: string, fallbackCurrency = 'RWF'): string | null {
  if (value == null || !Number.isFinite(Number(value))) return null;
  return formatCurrency(value, currency || fallbackCurrency, locale);
}

export function startingPriceLabel(value: number | null | undefined, currency?: string | null, locale?: string, fallbackCurrency = 'RWF'): string {
  const money = formatMoney(value, currency, locale, fallbackCurrency);
  return money ? `From ${money}` : 'Contact for pricing';
}

export function providerLocationLabel(provider: { distanceKm?: number | null }): string {
  return provider.distanceKm != null ? `${provider.distanceKm.toFixed(1)} km away` : 'Rwanda';
}

export function offeringForProvider(
  offerings: any[] | null,
  providerId: string,
): any | null {
  if (!offerings) return null;
  return (
    offerings.find((offering) => offering.providerId === providerId || offering.provider?.id === providerId) ??
    null
  );
}

export function offeringTitle(offering: any | null, fallback: string): string {
  return offering?.title || offering?.service?.name || fallback;
}

export function isVerified(provider: {
  verificationStatus?: string;
  businessVerified?: boolean;
  adminVerified?: boolean;
}): boolean {
  return provider.verificationStatus === 'VERIFIED' || !!provider.businessVerified || !!provider.adminVerified;
}
