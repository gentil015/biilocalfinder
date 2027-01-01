import { API_URL, type ProviderSearchItem } from '@/lib/api';
import type { IdeaList } from '@/components/idea-photos';
import type { CategoryNode } from '@/lib/categories';

/**
 * Public data for a page, read on the server so it is in the first
 * HTML a slow phone receives. If the API does not answer in time the page still
 * opens and the browser asks again.
 * A page is renewed as often as its most often renewed data, so a page that
 * may be older must say so in `revalidate`.
 */
export async function readPublic<T>(path: string, wait = 4000, revalidate = 300): Promise<T | null> {
  try {
    const response = await fetch(`${API_URL}/api${path}`, { next: { revalidate }, signal: AbortSignal.timeout(wait) });
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}

export async function homeData() {
  const [categories, providers, ideas] = await Promise.all([
    readPublic<CategoryNode[]>('/categories'),
    readPublic<{ items: ProviderSearchItem[] }>('/search/providers?limit=8&countryCode=RW'),
    readPublic<IdeaList>('/ideas?limit=12'),
  ]);
  return { categories, providers: providers?.items ?? null, ideas };
}
