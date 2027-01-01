import type { MetadataRoute } from 'next';
import { API_URL } from '@/lib/api';
import type { CategoryNode } from '@/lib/categories';
import { readPublic } from '@/lib/home-data';
import { absoluteUrl } from '@/lib/seo';
import { categoryIdOf, SERVICE_PAGES } from '@/lib/service-pages';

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
    if (!response.ok) throw new Error(`Provider search answered ${response.status}`);

    const result = (await response.json()) as { items?: { id: string }[]; total?: number };
    const items = result.items ?? [];
    for (const item of items) ids.add(item.id);
    if (items.length < pageSize || page * pageSize >= (result.total ?? 0)) break;
  }

  return Array.from(ids);
}

type Offering = { id: string; providerId: string; updatedAt?: string; service?: { category?: { slug?: string } } };

/** The most the API gives in one answer. */
const OFFERINGS_LIMIT = 100;
const WAIT = 8000;
const read = <T,>(path: string) => readPublic<T>(path, WAIT, revalidate);

/**
 * The services someone offers; the empty pages say "noindex". The offerings
 * tell us in one request. Only when that list is full do we ask about the
 * services that are not in it. Offerings also come from other countries; the
 * service pages show only providers the search finds.
 */
async function offeredServices(offerings: Offering[], providerIds: string[]) {
  const found = new Set(providerIds);
  const offered = new Set(offerings.filter(({ providerId }) => found.has(providerId)).map((offering) => offering.service?.category?.slug));
  const unseen = offerings.length < OFFERINGS_LIMIT ? [] : SERVICE_PAGES.filter((page) => !offered.has(page.category));
  if (unseen.length) {
    const tree = await read<CategoryNode[]>('/categories');
    await Promise.all(
      unseen.map(async (page) => {
        const categoryId = categoryIdOf(page, tree);
        if (categoryId && (await read<{ items: unknown[] }>(`/search/providers?limit=1&categoryId=${categoryId}`))?.items.length) offered.add(page.category);
      }),
    );
  }
  return SERVICE_PAGES.filter((page) => offered.has(page.category));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [providerIds, offerings, prices] = await Promise.all([
    loadProviderIds().catch(() => null),
    read<Offering[]>(`/service-offerings?limit=${OFFERINGS_LIMIT}`),
    read<unknown[]>('/price-guide'),
  ]);

  // An error keeps the last good sitemap. Without it, a short fault would take
  // all providers out of the sitemap for an hour. A build has no older one.
  if ((!providerIds || !offerings) && process.env.NEXT_PHASE !== 'phase-production-build') {
    throw new Error('The API did not answer; keeping the sitemap we have.');
  }

  const providerRoutes = (providerIds ?? []).map((id) => ({ url: absoluteUrl(`/providers/${id}`) }));
  const offeringRoutes = (offerings ?? []).map((offering) => ({
    url: absoluteUrl(`/service-offerings/${offering.id}`),
    ...(offering.updatedAt ? { lastModified: new Date(offering.updatedAt) } : {}),
  }));
  const serviceRoutes = (await offeredServices(offerings ?? [], providerIds ?? [])).flatMap((page) =>
    ['', '/rw'].map((language) => ({ url: absoluteUrl(`${language}/categories/${page.slug}`) })),
  );
  const priceRoutes = prices?.length ? ['/prices', '/rw/prices'].map((path) => ({ url: absoluteUrl(path) })) : [];

  return [...STATIC_ROUTES, ...priceRoutes, ...serviceRoutes, ...providerRoutes, ...offeringRoutes];
}
