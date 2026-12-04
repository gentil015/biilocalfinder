import type { ImageSourcePropType } from 'react-native';

export type MarketplaceCategory = {
  slug: string;
  name: string;
  hint: string;
  query: string;
  image: ImageSourcePropType;
};

export const MARKETPLACE_HERO_IMAGE = require('../../assets/home/categories/hero.jpg');
export const MARKETPLACE_DEFAULT_IMAGE = require('../../assets/home/categories/provider.jpg');

export const MARKETPLACE_CATEGORIES: MarketplaceCategory[] = [
  { slug: 'cleaning', name: 'Cleaning', hint: 'Homes and offices', query: 'cleaning', image: require('../../assets/home/categories/cleaning.png') },
  { slug: 'plumbing', name: 'Plumbing', hint: 'Leaks and fittings', query: 'plumbing', image: require('../../assets/home/categories/plumbing.png') },
  { slug: 'electrical', name: 'Electrical', hint: 'Wiring and repairs', query: 'electrical', image: require('../../assets/home/categories/electrical.png') },
  { slug: 'painting', name: 'Painting', hint: 'Interior and exterior', query: 'painting', image: require('../../assets/home/categories/painting.png') },
  { slug: 'photography', name: 'Photography', hint: 'Events and portraits', query: 'photography', image: require('../../assets/home/categories/photography.png') },
  { slug: 'construction', name: 'Construction', hint: 'Build and renovate', query: 'construction', image: require('../../assets/home/categories/construction.png') },
  { slug: 'transport', name: 'Transport', hint: 'Moving and delivery', query: 'transport', image: require('../../assets/home/categories/transport.png') },
  { slug: 'events', name: 'Events', hint: 'Planning and decor', query: 'events', image: require('../../assets/home/categories/events.png') },
  { slug: 'beauty', name: 'Beauty', hint: 'Salon and styling', query: 'beauty', image: require('../../assets/home/categories/beauty.png') },
  { slug: 'technology', name: 'Technology', hint: 'IT and devices', query: 'technology', image: require('../../assets/home/categories/technology.png') },
];

const IMAGE_KEYWORDS: Array<{ match: string[]; image: ImageSourcePropType }> = [
  { match: ['clean'], image: require('../../assets/home/categories/cleaning.png') },
  { match: ['plumb', 'pipe', 'water heater', 'leak'], image: require('../../assets/home/categories/plumbing.png') },
  { match: ['electric', 'wiring', 'solar', 'cctv'], image: require('../../assets/home/categories/electrical.png') },
  { match: ['paint', 'decor'], image: require('../../assets/home/categories/painting.png') },
  { match: ['photo', 'video', 'camera'], image: require('../../assets/home/categories/photography.png') },
  { match: ['construct', 'build', 'mason', 'roof', 'carpent'], image: require('../../assets/home/categories/construction.png') },
  { match: ['transport', 'driver', 'moving', 'delivery', 'taxi'], image: require('../../assets/home/categories/transport.png') },
  { match: ['event', 'wedding', 'party'], image: require('../../assets/home/categories/events.png') },
  { match: ['beauty', 'hair', 'makeup', 'salon', 'spa'], image: require('../../assets/home/categories/beauty.png') },
  { match: ['computer', 'laptop', 'it ', 'software', 'website', 'tech', 'network'], image: require('../../assets/home/categories/technology.png') },
];

export function categoryImageForText(text?: string | null): ImageSourcePropType {
  const value = (text ?? '').toLowerCase();
  return IMAGE_KEYWORDS.find((entry) => entry.match.some((keyword) => value.includes(keyword)))?.image ?? MARKETPLACE_DEFAULT_IMAGE;
}
