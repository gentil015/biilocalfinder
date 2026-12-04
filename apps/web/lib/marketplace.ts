export type MarketplaceCategory = {
  slug: string;
  name: string;
  hint: string;
  image: string;
  query: string;
};

export const MARKETPLACE_CATEGORIES: MarketplaceCategory[] = [
  {
    slug: 'cleaning',
    name: 'Cleaning',
    hint: 'Homes and offices',
    image: '/images/categories/cleaning.png',
    query: 'cleaning',
  },
  {
    slug: 'plumbing',
    name: 'Plumbing',
    hint: 'Leaks and fittings',
    image: '/images/categories/plumbing.png',
    query: 'plumbing',
  },
  {
    slug: 'electrical',
    name: 'Electrical',
    hint: 'Wiring and repairs',
    image: '/images/categories/electrical.png',
    query: 'electrical',
  },
  {
    slug: 'painting',
    name: 'Painting',
    hint: 'Interior and exterior',
    image: '/images/categories/painting.png',
    query: 'painting',
  },
  {
    slug: 'photography',
    name: 'Photography',
    hint: 'Events and portraits',
    image: '/images/categories/photography.png',
    query: 'photography',
  },
  {
    slug: 'construction',
    name: 'Construction',
    hint: 'Build and renovate',
    image: '/images/categories/construction.png',
    query: 'construction',
  },
  {
    slug: 'transport',
    name: 'Transport',
    hint: 'Moving and delivery',
    image: '/images/categories/transport.png',
    query: 'transport',
  },
  {
    slug: 'events',
    name: 'Events',
    hint: 'Planning and decor',
    image: '/images/categories/events.png',
    query: 'events',
  },
  {
    slug: 'beauty',
    name: 'Beauty',
    hint: 'Salon and styling',
    image: '/images/categories/beauty.png',
    query: 'beauty',
  },
  {
    slug: 'technology',
    name: 'Technology',
    hint: 'IT and devices',
    image: '/images/categories/technology.png',
    query: 'technology',
  },
];

const IMAGE_KEYWORDS: Array<{ match: string[]; image: string }> = [
  { match: ['clean'], image: '/images/categories/cleaning.png' },
  { match: ['plumb', 'pipe', 'water heater', 'leak'], image: '/images/categories/plumbing.png' },
  { match: ['electric', 'wiring', 'solar', 'cctv'], image: '/images/categories/electrical.png' },
  { match: ['paint', 'decor'], image: '/images/categories/painting.png' },
  { match: ['photo', 'video', 'camera'], image: '/images/categories/photography.png' },
  { match: ['construct', 'build', 'mason', 'roof', 'carpent'], image: '/images/categories/construction.png' },
  { match: ['transport', 'driver', 'moving', 'delivery', 'taxi'], image: '/images/categories/transport.png' },
  { match: ['event', 'wedding', 'party'], image: '/images/categories/events.png' },
  { match: ['beauty', 'hair', 'makeup', 'salon', 'spa'], image: '/images/categories/beauty.png' },
  { match: ['computer', 'laptop', 'it ', 'software', 'website', 'tech', 'network'], image: '/images/categories/technology.png' },
];

export function categoryImageForText(text?: string | null): string {
  const value = (text ?? '').toLowerCase();
  const match = IMAGE_KEYWORDS.find((entry) => entry.match.some((keyword) => value.includes(keyword)));
  return match?.image ?? '/images/categories/provider.jpg';
}

export function formatMoney(value: number | null | undefined, currency?: string | null): string | null {
  if (value == null || !Number.isFinite(Number(value))) return null;
  const code = currency || 'RWF';
  return `${code} ${Number(value).toLocaleString('en-US')}`;
}

export function startingPriceLabel(value: number | null | undefined, currency?: string | null): string {
  const money = formatMoney(value, currency);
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

export function isVerified(provider: { verificationStatus?: string; businessVerified?: boolean }): boolean {
  return provider.verificationStatus === 'VERIFIED' || !!provider.businessVerified;
}
