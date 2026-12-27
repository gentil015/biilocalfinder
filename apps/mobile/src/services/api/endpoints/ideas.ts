import { apiRequest, toQueryString } from '../client';
import type { PortfolioDetails } from '@/src/utils/portfolio';

/** One photo of finished work. */
export interface Idea {
  id: string;
  url: string;
  title: string;
  category: { slug: string; name: string } | null;
  saved: boolean;
  provider: {
    id: string;
    businessName: string;
    avatarUrl?: string | null;
    rating: number;
    reviewCount: number;
    verified: boolean;
    city?: string | null;
  };
}

export interface IdeaDetail extends Idea {
  description?: string | null;
  details?: PortfolioDetails | null;
  beforeUrl?: string | null;
  /** What to ask for, when that is clear. */
  serviceId?: string | null;
  more: Idea[];
}

export interface IdeaPage {
  items: Idea[];
  total: number;
  page: number;
  limit: number;
  categories: { slug: string; name: string; count: number }[];
}

export const ideasApi = {
  list: (params: { category?: string; page?: number; limit?: number } = {}) =>
    apiRequest<IdeaPage>(`/ideas${toQueryString({ ...params })}`),
  saved: () => apiRequest<Idea[]>('/ideas/saved'),
  one: (id: string) => apiRequest<IdeaDetail>(`/ideas/${encodeURIComponent(id)}`),
  setSaved: (id: string, saved: boolean) =>
    apiRequest<{ saved: boolean }>(`/ideas/${encodeURIComponent(id)}/save`, { method: saved ? 'POST' : 'DELETE' }),
};
