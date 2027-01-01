import type { ProviderSearchItem } from '@/lib/api';
import type { CategoryNode } from '@/lib/categories';
import { readPublic } from '@/lib/home-data';
import { categoryIdOf, type ServicePage } from '@/lib/service-pages';

export type ServiceJob = { id: string; name: string };

/** Who offers a service, and the jobs in it. `providers` is null when the API did not answer, which is not the same as nobody. */
export async function serviceData(page: ServicePage) {
  const categoryId = categoryIdOf(page, await readPublic<CategoryNode[]>('/categories'));
  const [found, services] = categoryId
    ? await Promise.all([
        readPublic<{ items: ProviderSearchItem[] }>(`/search/providers?limit=24&categoryId=${categoryId}`),
        readPublic<ServiceJob[]>(`/services?categoryId=${categoryId}`),
      ])
    : [null, null];
  const jobs = (services ?? []).map(({ id, name }): ServiceJob => ({ id, name }));
  return { categoryId, providers: found?.items ?? null, jobs };
}
