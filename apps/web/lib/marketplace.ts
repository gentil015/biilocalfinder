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
    image: '/images/categories/cleaning.jpg',
    query: 'cleaning',
  },
  {
    slug: 'plumbing',
    name: 'Plumbing',
    hint: 'Leaks and fittings',
    image: '/images/categories/plumbing.jpg',
    query: 'plumbing',
  },
  {
    slug: 'electrical',
    name: 'Electrical',
    hint: 'Wiring and repairs',
    image: '/images/categories/electrical.jpg',
    query: 'electrical',
  },
  {
    slug: 'painting',
    name: 'Painting',
    hint: 'Interior and exterior',
    image: '/images/categories/painting.jpg',
    query: 'painting',
  },
  {
    slug: 'photography',
    name: 'Photography',
    hint: 'Events and portraits',
    image: '/images/categories/photography.jpg',
    query: 'photography',
  },
  {
    slug: 'construction',
    name: 'Construction',
    hint: 'Build and renovate',
    image: '/images/categories/construction.jpg',
    query: 'construction',
  },
  {
    slug: 'transport',
    name: 'Transport',
    hint: 'Moving and delivery',
    image: '/images/categories/transport.jpg',
    query: 'transport',
  },
  {
    slug: 'events',
    name: 'Events',
    hint: 'Planning and decor',
    image: '/images/categories/events.jpg',
    query: 'events',
  },
  {
    slug: 'beauty',
    name: 'Beauty',
    hint: 'Salon and styling',
    image: '/images/categories/beauty.jpg',
    query: 'beauty',
  },
  {
    slug: 'technology',
    name: 'Technology',
    hint: 'IT and devices',
    image: '/images/categories/technology.jpg',
    query: 'technology',
  },
];

const IMAGE_KEYWORDS: Array<{ match: string[]; image: string }> = [
  { match: ['clean'], image: '/images/categories/cleaning.jpg' },
  { match: ['plumb', 'pipe', 'water heater', 'leak'], image: '/images/categories/plumbing.jpg' },
  { match: ['electric', 'wiring', 'solar', 'cctv'], image: '/images/categories/electrical.jpg' },
  { match: ['paint', 'decor'], image: '/images/categories/painting.jpg' },
  { match: ['photo', 'video', 'camera'], image: '/images/categories/photography.jpg' },
  { match: ['construct', 'build', 'mason', 'roof', 'carpent'], image: '/images/categories/construction.jpg' },
  { match: ['transport', 'driver', 'moving', 'delivery', 'taxi'], image: '/images/categories/transport.jpg' },
  { match: ['event', 'wedding', 'party'], image: '/images/categories/events.jpg' },
  { match: ['beauty', 'hair', 'makeup', 'salon', 'spa'], image: '/images/categories/beauty.jpg' },
  { match: ['computer', 'laptop', 'it ', 'software', 'website', 'tech', 'network'], image: '/images/categories/technology.jpg' },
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
