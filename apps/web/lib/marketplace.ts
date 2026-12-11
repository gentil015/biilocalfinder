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
  cleaning: `${CLOUDINARY_BASE}/v1796424488/cleaning.png`,
  plumbing: `${CLOUDINARY_BASE}/v1796425162/plumbing.png`,
  electrical: `${CLOUDINARY_BASE}/v1796424748/electrical.png`,
  painting: `${CLOUDINARY_BASE}/v1796425140/painting.png`,
  photography: `${CLOUDINARY_BASE}/v1796425153/photography.png`,
  construction: `${CLOUDINARY_BASE}/v1796424737/construction.png`,
  transport: `${CLOUDINARY_BASE}/v1796425180/transport.png`,
  events: `${CLOUDINARY_BASE}/v1796425129/events.png`,
  beauty: `${CLOUDINARY_BASE}/beauty`,
  technology: `${CLOUDINARY_BASE}/v1796425172/technology.png`,
} as const;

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
    slug: 'photography',
    name: 'Photography',
    hint: 'Events and portraits',
    image: MARKETPLACE_CATEGORY_IMAGES.photography,
    query: 'photography',
  },
  {
    slug: 'construction',
    name: 'Construction',
    hint: 'Build and renovate',
    image: MARKETPLACE_CATEGORY_IMAGES.construction,
    query: 'construction',
  },
  {
    slug: 'transport',
    name: 'Transport',
    hint: 'Moving and delivery',
    image: MARKETPLACE_CATEGORY_IMAGES.transport,
    query: 'transport',
  },
  {
    slug: 'events',
    name: 'Events',
    hint: 'Planning and decor',
    image: MARKETPLACE_CATEGORY_IMAGES.events,
    query: 'events',
  },
  {
    slug: 'beauty',
    name: 'Beauty',
    hint: 'Salon and styling',
    image: MARKETPLACE_CATEGORY_IMAGES.beauty,
    query: 'beauty',
  },
  {
    slug: 'technology',
    name: 'Technology',
    hint: 'IT and devices',
    image: MARKETPLACE_CATEGORY_IMAGES.technology,
    query: 'technology',
  },
];

const IMAGE_KEYWORDS: Array<{ match: string[]; image: string }> = [
  { match: ['clean'], image: MARKETPLACE_CATEGORY_IMAGES.cleaning },
  { match: ['plumb', 'pipe', 'water heater', 'leak'], image: MARKETPLACE_CATEGORY_IMAGES.plumbing },
  { match: ['electric', 'wiring', 'solar', 'cctv'], image: MARKETPLACE_CATEGORY_IMAGES.electrical },
  { match: ['paint', 'decor'], image: MARKETPLACE_CATEGORY_IMAGES.painting },
  { match: ['photo', 'video', 'camera'], image: MARKETPLACE_CATEGORY_IMAGES.photography },
  { match: ['construct', 'build', 'mason', 'roof', 'carpent'], image: MARKETPLACE_CATEGORY_IMAGES.construction },
  { match: ['transport', 'driver', 'moving', 'delivery', 'taxi'], image: MARKETPLACE_CATEGORY_IMAGES.transport },
  { match: ['event', 'wedding', 'party'], image: MARKETPLACE_CATEGORY_IMAGES.events },
  { match: ['beauty', 'hair', 'makeup', 'salon', 'spa'], image: MARKETPLACE_CATEGORY_IMAGES.beauty },
  { match: ['computer', 'laptop', 'it ', 'software', 'website', 'tech', 'network'], image: MARKETPLACE_CATEGORY_IMAGES.technology },
];

export function categoryImageForText(text?: string | null): string {
  const value = (text ?? '').toLowerCase();
  const match = IMAGE_KEYWORDS.find((entry) => entry.match.some((keyword) => value.includes(keyword)));
  return match?.image ?? '/images/categories/provider.webp';
}

export function formatMoney(value: number | null | undefined, currency?: string | null, locale?: string): string | null {
  if (value == null || !Number.isFinite(Number(value))) return null;
  return formatCurrency(value, currency || 'RWF', locale);
}

export function startingPriceLabel(value: number | null | undefined, currency?: string | null, locale?: string): string {
  const money = formatMoney(value, currency, locale);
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
