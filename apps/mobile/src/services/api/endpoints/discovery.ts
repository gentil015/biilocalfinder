import { apiRequest, toQueryString } from '../client';
import { normalizeOffering, normalizeProvider, normalizeReview, normalizeReviewSummary } from '../normalizers';
import type {
  Category,
  NotificationItem,
  OfferingItem,
  Paginated,
  ProviderDetail,
  ReviewItem,
  ReviewSummary,
  ServiceItem,
  ServiceWithCategory,
} from '@/src/types/api';

export interface ProviderSearchParams {
  q?: string;
  serviceId?: string;
  categoryId?: string;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  minRating?: number;
  minPrice?: number;
  maxPrice?: number;
  minExperience?: number;
  availableNow?: boolean;
  verifiedOnly?: boolean;
  sort?: string;
  attributes?: Record<string, string>;
  page?: number;
  limit?: number;
}

export interface ServiceSearchParams {
  q?: string;
  categoryId?: string;
  limit?: number;
}

export interface ServiceSearchResult {
  items: ServiceWithCategory[];
  total: number;
}

export interface PublicOfferingParams {
  providerId?: string;
  serviceId?: string;
  categoryId?: string;
  q?: string;
  limit?: number;
}

export interface GeocodeResult {
  label: string;
  latitude: number;
  longitude: number;
  city?: string | null;
  country?: string | null;
}

export interface PersonalizationHome {
  greeting: string;
  personalizationEnabled: boolean;
  coldStartStage: 'NEW' | 'SOME_ACTIVITY' | 'ESTABLISHED';
  sections: Record<string, unknown>;
}

export interface FindForMeCriteria {
  key: string;
  name?: string | null;
  value: string;
}

export interface FindForMeProvider extends ProviderDetail {
  matchReasons?: string[];
  score?: number;
}

export interface FindForMeResult {
  reply: string;
  language: 'en' | 'rw' | 'fr' | 'sw' | 'es';
  criteria: FindForMeCriteria[];
  filters: Record<string, unknown>;
  attributes?: Record<string, string>;
  total: number;
  page: number;
  limit: number;
  providers: FindForMeProvider[];
  alternatives: FindForMeProvider[];
  suggestions: string[];
  serviceId?: string;
  serviceLabel?: string;
  exact: boolean;
}

/** A kind of work we have, for a search that found nobody. */
export interface SearchedTrade {
  slug: string;
  name: string;
  /** The service to ask for when the exact one is not known. */
  serviceId: string;
}

export const discoveryApi = {
  categories: (flat = false) => apiRequest<Category[]>(`/categories${flat ? '?flat=true' : ''}`),
  categoryAttributes: (id: string) => apiRequest<unknown[]>(`/categories/${id}/attributes`),
  services: (categoryId?: string) =>
    apiRequest<ServiceItem[]>(`/services${categoryId ? toQueryString({ categoryId }) : ''}`),
  service: (id: string) => apiRequest<ServiceWithCategory>(`/services/${id}`),
  searchServices: (params: ServiceSearchParams) =>
    apiRequest<ServiceSearchResult>(`/services/search${toQueryString({ ...params })}`),
  publicOfferings: async (params: PublicOfferingParams = {}) => {
    const rows = await apiRequest<OfferingItem[]>(`/service-offerings${toQueryString({ ...params })}`);
    return rows.map(normalizeOffering);
  },
  searchProviders: async (params: ProviderSearchParams) => {
    const result = await apiRequest<Paginated<ProviderDetail> & { trades?: SearchedTrade[] }>(`/search/providers${toQueryString({ ...params })}`);
    return { ...result, items: result.items.map(normalizeProvider) };
  },
  provider: async (id: string, location?: { lat?: number; lng?: number }) =>
    normalizeProvider(await apiRequest<ProviderDetail>(`/providers/${id}${location ? toQueryString(location) : ''}`)),
  providerContact: (id: string) =>
    apiRequest<{ phone?: string | null; email?: string | null }>(`/providers/${id}/contact`),
  providerReviews: async (
    id: string,
    params: { page?: number; limit?: number; sort?: string; verifiedOnly?: boolean; withPhotos?: boolean } = {},
  ) => {
    const result = await apiRequest<Paginated<ReviewItem>>(`/providers/${id}/reviews${toQueryString(params)}`);
    return { ...result, items: result.items.map(normalizeReview) };
  },
  pastClients: (id: string) =>
    apiRequest<{ id: string; name: string; work: string; comment: string; wroteAt: string }[]>(`/providers/${id}/past-clients`),
  reviewSummary: async (id: string): Promise<ReviewSummary | null> =>
    normalizeReviewSummary(await apiRequest<ReviewSummary>(`/providers/${id}/reviews/summary`)),
  favorites: async () => {
    const rows = await apiRequest<Array<ProviderDetail | { provider?: ProviderDetail | null }>>('/favorites');
    return rows.map((row) => (row && 'provider' in row && row.provider ? row.provider : row)).map((provider) => normalizeProvider(provider as ProviderDetail));
  },
  addFavorite: (providerId: string) => apiRequest<unknown>(`/favorites/${providerId}`, { method: 'POST' }),
  removeFavorite: (providerId: string) => apiRequest<{ success: boolean }>(`/favorites/${providerId}`, { method: 'DELETE' }),
  personalizationHome: (lat?: number, lng?: number) =>
    apiRequest<PersonalizationHome>(`/personalization/home${lat !== undefined && lng !== undefined ? toQueryString({ lat, lng }) : ''}`),
  geocode: (q: string) => apiRequest<GeocodeResult[]>(`/locations/search${toQueryString({ q })}`),
  savedSearches: () => apiRequest<unknown[]>('/saved-searches'),
  saveSearch: (dto: Record<string, unknown>) =>
    apiRequest<unknown>('/saved-searches', { method: 'POST', body: JSON.stringify(dto) }),
  deleteSavedSearch: (id: string) => apiRequest<{ success: boolean }>(`/saved-searches/${id}`, { method: 'DELETE' }),
  findForMe: async (data: {
    message: string;
    history?: Array<{ role: 'user' | 'assistant'; text: string }>;
    language?: 'en' | 'rw' | 'fr' | 'sw' | 'es';
    lat?: number;
    lng?: number;
    radiusKm?: number;
    limit?: number;
    page?: number;
  }) => {
    const result = await apiRequest<FindForMeResult>('/find-for-me/search', {
      method: 'POST',
      body: JSON.stringify({ ...data, consentToProcess: true }),
    });
    return {
      ...result,
      providers: result.providers.map(normalizeProvider),
      alternatives: result.alternatives.map(normalizeProvider),
    };
  },
};

export type { NotificationItem };
