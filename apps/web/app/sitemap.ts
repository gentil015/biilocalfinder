import type { MetadataRoute } from 'next';
import { API_URL } from '@/lib/api';
import { guidePrices } from '@/lib/price-guide';
import { absoluteUrl } from '@/lib/seo';
import { serviceData } from '@/lib/service-data';
import { SERVICE_PAGES } from '@/lib/service-pages';

export const revalidate = 3600;

// No made-up dates: a search engine stops trusting them when they are always "now".
const STATIC_ROUTES: MetadataRoute.Sitemap = ['/', '/rw', '/search', '/categories', '/rw/categories', '/promise', '/rw/promise', '/ideas', '/find', '/join', '/assistant', '/ai-assistants', '/global', '/terms', '/privacy'].map(
  (path) => ({ url: absoluteUrl(path) }),
);

async function loadProviderIds() {
  const ids = new Set<string>();
  const pageSize = 50;
  const maxPages = 40;

  for (let page = 1; page <= maxPages; page += 1) {
    const response = await fetch(`${API_URL}/api/search/providers?page=${page}&limit=${pageSize}`, {
      next: { revalidate },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) break;

    const result = (await response.json()) as { items?: { id: string }[]; total?: number };
    const items = result.items ?? [];
    for (const item of items) ids.add(item.id);
    if (items.length < pageSize || page * pageSize >= (result.total ?? 0)) break;
  }

  return Array.from(ids);
}

async function loadServiceOfferingEntries() {
  const response = await fetch(`${API_URL}/api/service-offerings`, {
    next: { revalidate },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) return [] as { id: string; updatedAt?: string }[];
  const result = (await response.json()) as { id: string; updatedAt?: string }[];
  return Array.isArray(result) ? result : [];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let providerRoutes: MetadataRoute.Sitemap = [];
  let offeringRoutes: MetadataRoute.Sitemap = [];

  try {
    const ids = await loadProviderIds();
    providerRoutes = ids.map((id) => ({ url: absoluteUrl(`/providers/${id}`) }));
  } catch {
    providerRoutes = [];
  }

  try {
    const entries = await loadServiceOfferingEntries();
    offeringRoutes = entries.map((entry) => ({
      url: absoluteUrl(`/service-offerings/${entry.id}`),
      ...(entry.updatedAt ? { lastModified: new Date(entry.updatedAt) } : {}),
    }));
  } catch {
    offeringRoutes = [];
  }

  // Only services someone offers; the empty pages say "noindex".
  const services = await Promise.all(SERVICE_PAGES.map(async (page) => ({ page, ...(await serviceData(page)) })));
  const serviceRoutes = services
    .filter(({ providers }) => providers?.length)
    .flatMap(({ page }) => ['', '/rw'].map((language) => ({ url: absoluteUrl(`${language}/categories/${page.slug}`) })));

  const priceRoutes = (await guidePrices()).length ? ['/prices', '/rw/prices'].map((path) => ({ url: absoluteUrl(path) })) : [];

  return [...STATIC_ROUTES, ...priceRoutes, ...serviceRoutes, ...providerRoutes, ...offeringRoutes];
}
