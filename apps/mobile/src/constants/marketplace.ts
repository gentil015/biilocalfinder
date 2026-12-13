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
  photography: `${CLOUDINARY_BASE}/v1796425153/photography.png`,
  construction: `${CLOUDINARY_BASE}/v1796424737/construction.png`,
  transport: `${CLOUDINARY_BASE}/v1796425180/transport.png`,
  events: `${CLOUDINARY_BASE}/v1796425129/events.png`,
  beauty: `${CLOUDINARY_BASE}/beauty`,
  technology: `${CLOUDINARY_BASE}/v1796425172/technology.png`,
} as const;

export const MARKETPLACE_HERO_IMAGE = `${CLOUDINARY_BASE}/v1796915656/file_00000000610c8211aefbb13d0fcc7566.png`;
export const MARKETPLACE_DEFAULT_IMAGE = require('../../assets/home/categories/provider.jpg');

export const MARKETPLACE_CATEGORIES: MarketplaceCategory[] = [
  { slug: 'cleaning', name: 'Cleaning', hint: 'Homes and offices', query: 'cleaning', image: MARKETPLACE_CATEGORY_IMAGES.cleaning },
  { slug: 'plumbing', name: 'Plumbing', hint: 'Leaks and fittings', query: 'plumbing', image: MARKETPLACE_CATEGORY_IMAGES.plumbing },
  { slug: 'electrical', name: 'Electrical', hint: 'Wiring and repairs', query: 'electrical', image: MARKETPLACE_CATEGORY_IMAGES.electrical },
  { slug: 'painting', name: 'Painting', hint: 'Interior and exterior', query: 'painting', image: MARKETPLACE_CATEGORY_IMAGES.painting },
  { slug: 'photography', name: 'Photography', hint: 'Events and portraits', query: 'photography', image: MARKETPLACE_CATEGORY_IMAGES.photography },
  { slug: 'construction', name: 'Construction', hint: 'Build and renovate', query: 'construction', image: MARKETPLACE_CATEGORY_IMAGES.construction },
  { slug: 'transport', name: 'Transport', hint: 'Moving and delivery', query: 'transport', image: MARKETPLACE_CATEGORY_IMAGES.transport },
  { slug: 'events', name: 'Events', hint: 'Planning and decor', query: 'events', image: MARKETPLACE_CATEGORY_IMAGES.events },
  { slug: 'beauty', name: 'Beauty', hint: 'Salon and styling', query: 'beauty', image: MARKETPLACE_CATEGORY_IMAGES.beauty },
  { slug: 'technology', name: 'Technology', hint: 'IT and devices', query: 'technology', image: MARKETPLACE_CATEGORY_IMAGES.technology },
];

const IMAGE_KEYWORDS: Array<{ match: string[]; image: MarketplaceImage }> = [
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

export function categoryImageForText(text?: string | null): MarketplaceImage {
  const value = (text ?? '').toLowerCase();
  return IMAGE_KEYWORDS.find((entry) => entry.match.some((keyword) => value.includes(keyword)))?.image ?? MARKETPLACE_DEFAULT_IMAGE;
}
