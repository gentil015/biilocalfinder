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
    background_color: '#FFFFFF',
    theme_color: '#17181A',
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
        src: '/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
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
    // Shown by Android in its install window.
    screenshots: [
      { src: '/images/install/home.webp', sizes: '780x1688', type: 'image/webp', form_factor: 'narrow', label: 'Find a provider near you' },
      { src: '/images/install/services.webp', sizes: '780x1688', type: 'image/webp', form_factor: 'narrow', label: 'Browse by service' },
    ],
    shortcuts: [
      { name: 'Find a provider', short_name: 'Find', url: '/search', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
      { name: 'Help', short_name: 'Help', url: '/assistant', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
      { name: 'My jobs', short_name: 'My jobs', url: '/requests', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
      { name: 'Messages', short_name: 'Messages', url: '/messages', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
    ],
  };
}
