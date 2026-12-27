import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        // The other private pages send "noindex" (see next.config.mjs), which a
        // search engine can only read when it may open them.
        disallow: ['/admin', '/dashboard', '/provider/'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
