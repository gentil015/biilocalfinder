import type { MetadataRoute } from 'next';
import { DEFAULT_DESCRIPTION, SITE_NAME } from '@/lib/seo';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: 'BII',
    description: DEFAULT_DESCRIPTION,
    id: '/',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#FAF8F2',
    theme_color: '#0B1712',
    lang: 'en',
    dir: 'ltr',
    categories: ['business', 'productivity', 'lifestyle'],
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
      {
        src: '/apple-icon-180.png',
        sizes: '180x180',
        type: 'image/png',
        purpose: 'any',
      },
    ],
    shortcuts: [
      { name: 'Find providers', short_name: 'Find', url: '/search', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
      { name: 'AI Assistant', short_name: 'Assistant', url: '/assistant', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
      { name: 'My bookings', short_name: 'Bookings', url: '/bookings', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
      { name: 'Messages', short_name: 'Messages', url: '/messages', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
    ],
  };
}
