import { API_URL, type ProviderSearchItem } from '@/lib/api';
import type { CategoryNode } from '@/lib/categories';

/**
 * Public data for the landing page, read on the server so it is in the first
 * HTML a slow phone receives. If the API does not answer in time the page still
 * opens and the browser asks again.
 */
async function read<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`${API_URL}/api${path}`, { next: { revalidate: 300 }, signal: AbortSignal.timeout(4000) });
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}

export async function homeData() {
  const [categories, providers] = await Promise.all([
    read<CategoryNode[]>('/categories'),
    read<{ items: ProviderSearchItem[] }>('/search/providers?limit=4&countryCode=RW'),
  ]);
  return { categories, providers: providers?.items ?? null };
}
