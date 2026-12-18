export type MarketplaceImage = string | number;

export type MarketplaceCategory = {
  slug: string;
  name: string;
  hint: string;
  query: string;
  image: MarketplaceImage;
};

/**
 * Remote category artwork hosted on Cloudinary. Keeping the URLs here means a
 * single change updates the home rail, the explore rail, and every card that
 * falls back to a category image.
 */
const CLOUDINARY_BASE = 'https://res.cloudinary.com/hwm4as8a/image/upload/f_auto,q_auto';

export const MARKETPLACE_CATEGORY_IMAGES = {
  cleaning: `${CLOUDINARY_BASE}/v1796424488/cleaning.png`,
  plumbing: `${CLOUDINARY_BASE}/v1796425162/plumbing.png`,
  electrical: `${CLOUDINARY_BASE}/v1796424748/electrical.png`,
  painting: `${CLOUDINARY_BASE}/v1796425140/painting.png`,
  events: `${CLOUDINARY_BASE}/v1796425129/events.png`,
} as const;

export const MARKETPLACE_HERO_IMAGE = `${CLOUDINARY_BASE}/v1796915656/file_00000000610c8211aefbb13d0fcc7566.png`;
export const MARKETPLACE_DEFAULT_IMAGE = require('../../assets/home/categories/provider.jpg');

export const MARKETPLACE_CATEGORIES: MarketplaceCategory[] = [
  { slug: 'cleaning', name: 'Cleaning', hint: 'Homes and offices', query: 'cleaning', image: MARKETPLACE_CATEGORY_IMAGES.cleaning },
  { slug: 'plumbing', name: 'Plumbing', hint: 'Leaks and fittings', query: 'plumbing', image: MARKETPLACE_CATEGORY_IMAGES.plumbing },
  { slug: 'electrical', name: 'Electrical', hint: 'Wiring and repairs', query: 'electrical', image: MARKETPLACE_CATEGORY_IMAGES.electrical },
  { slug: 'painting', name: 'Painting', hint: 'Interior and exterior', query: 'painting', image: MARKETPLACE_CATEGORY_IMAGES.painting },
  { slug: 'events', name: 'Events', hint: 'Planning and decor', query: 'events', image: MARKETPLACE_CATEGORY_IMAGES.events },
];

const IMAGE_KEYWORDS: Array<{ match: string[]; image: MarketplaceImage }> = [
  { match: ['clean'], image: MARKETPLACE_CATEGORY_IMAGES.cleaning },
  { match: ['plumb', 'pipe', 'water heater', 'leak'], image: MARKETPLACE_CATEGORY_IMAGES.plumbing },
  { match: ['electric', 'wiring', 'solar', 'cctv'], image: MARKETPLACE_CATEGORY_IMAGES.electrical },
  { match: ['paint', 'decor'], image: MARKETPLACE_CATEGORY_IMAGES.painting },
  { match: ['event', 'wedding', 'party', 'photo', 'dj', 'cater'], image: MARKETPLACE_CATEGORY_IMAGES.events },
];

export function categoryImageForText(text?: string | null): MarketplaceImage {
  const value = (text ?? '').toLowerCase();
  return IMAGE_KEYWORDS.find((entry) => entry.match.some((keyword) => value.includes(keyword)))?.image ?? MARKETPLACE_DEFAULT_IMAGE;
}
