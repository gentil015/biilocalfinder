/** @type {import('next').NextConfig} */
const isProd = process.env.NODE_ENV === 'production';

// Next injects inline bootstrap scripts, so 'unsafe-inline' is required unless
// the app moves to a nonce-based middleware setup. 'unsafe-eval' is only
// needed by the dev server.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://accounts.google.com${isProd ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline' https://accounts.google.com",
  "img-src 'self' data: blob: https: http://localhost:*",
  // Chat videos and voice messages are served from file storage.
  "media-src 'self' blob: data: https: http://localhost:*",
  "font-src 'self' data:",
  "connect-src 'self' https: http://localhost:* ws: wss:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "frame-src 'self' https://accounts.google.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(isProd ? ['upgrade-insecure-requests'] : []),
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=(self)' },
  { key: 'X-DNS-Prefetch-Control', value: 'off' },
  ...(isProd
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }]
    : []),
];

// Host canonicalization (apex vs www vs old deployment hosts) is handled at
// the hosting layer. Redirecting hosts here as well can create an infinite
// redirect loop when the platform redirects in the opposite direction.

// Authenticated and account-specific surfaces should never be indexed, even
// if a crawler ignores robots.txt. The public marketplace routes are excluded.
const PRIVATE_ROUTES = [
  '/auth/:path*',
  '/favorites',
  '/notifications',
  '/payment-return',
  '/saved',
  '/account',
  '/account/:path*',
  '/admin',
  '/admin/:path*',
  '/bookings',
  '/bookings/:path*',
  '/compare',
  '/connect-ai',
  '/dashboard',
  '/dashboard/:path*',
  '/disputes',
  '/disputes/:path*',
  '/forgot-password',
  '/invite/:path*',
  '/j/:path*',
  '/login',
  '/messages',
  '/messages/:path*',
  '/past-client/:path*',
  '/provider',
  '/provider/:path*',
  '/register',
  '/requests',
  '/requests/:path*',
  '/reset-password',
  '/saved-searches',
  '/settings',
  '/settings/:path*',
  '/verify-email',
];

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: { cpus: 2 },
  images: {
    // Small copies of uploaded photos, for lib/photo.ts and the mobile app
    // (src/utils/photo.ts). Installed apps ask for these widths: add new ones,
    // do not remove any. Few widths and one format, as each new copy counts
    // towards the monthly allowance.
    remotePatterns: [
      { protocol: 'https', hostname: 'br-odd-butterfly-b43yk9wy.storage.c-6.us-east-2.aws.neon.tech', pathname: '/assets/uploads/**' },
    ],
    deviceSizes: [800, 1200],
    imageSizes: [160, 480],
    qualities: [75],
    formats: ['image/webp'],
    // An uploaded file never changes; a new photo gets a new name.
    minimumCacheTTL: 31536000,
  },
  async redirects() {
    // An old group page; its services have their own pages now.
    return [
      { source: '/categories/events', destination: '/categories', permanent: true },
      { source: '/offline', destination: '/offline.html', permanent: false },
    ];
  },
  async headers() {
    return [
      { source: '/(.*)', headers: securityHeaders },
      ...PRIVATE_ROUTES.map((source) => ({
        source,
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      })),
    ];
  },
};
export default nextConfig;
