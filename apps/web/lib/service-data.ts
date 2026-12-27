import type { ProviderSearchItem } from '@/lib/api';
import type { CategoryNode } from '@/lib/categories';
import { readPublic } from '@/lib/home-data';
import { categoryIdOf, type ServicePage } from '@/lib/service-pages';

/** Who offers a service. `providers` is null when the API did not answer, which is not the same as nobody. */
export async function serviceData(page: ServicePage) {
  const categoryId = categoryIdOf(page, await readPublic<CategoryNode[]>('/categories'));
  const found = categoryId
    ? await readPublic<{ items: ProviderSearchItem[] }>(`/search/providers?limit=24&categoryId=${categoryId}`)
    : null;
  return { categoryId, providers: found?.items ?? null };
}
