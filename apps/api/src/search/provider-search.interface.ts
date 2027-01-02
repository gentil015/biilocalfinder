import { SearchProvidersDto } from './dto/search-providers.dto';

export interface ProviderSearchResultItem {
  id: string;
  businessName: string;
  avatarUrl: string | null;
  description?: string | null;
  bio?: string | null;
  rating: number;
  reviewCount: number;
  verifiedReviewCount: number;
  verificationStatus: string;
  businessVerified: boolean;
  adminVerified: boolean;
  availabilityStatus: string;
  yearsOfExperience: number;
  distanceKm: number | null;
  // Only meaningful when the search included lat/lng: true when the query
  // point falls inside one of this provider's drawn coverage circles
  // (spec §12 "Serves your area"), not just "somewhat nearby". Null when
  // the search wasn't geo-scoped at all.
  servesArea: boolean | null;
  startingPrice: number | null;
  // Up to three service names, so a result card can say what the provider does.
  // Not called `services`: installed mobile apps read that as offering records.
  serviceNames: string[];
  currency: string;
  latitude: number | null;
  longitude: number | null;
  score: number;
  matchReasons?: string[];
}

/** A kind of work we have, for a search that found nobody. */
export interface SearchedTrade {
  slug: string;
  name: string;
  /** The service to ask for when the exact one is not known. */
  serviceId: string;
}

export interface ProviderSearchResult {
  items: ProviderSearchResultItem[];
  total: number;
  page: number;
  limit: number;
  /** Only when nobody was found: the work the search is about. */
  trades?: SearchedTrade[];
}

// The controller depends on this interface only. `PostgresProviderSearchService`
// is the MVP implementation (Postgres full-text + PostGIS radius search);
// `OpenSearchProviderSearchService` can implement the same interface later
// (spec §51) without the controller or frontend changing at all.
export interface ProviderSearchOptions {
  /**
   * Paid plans do not change the order. For AI assistants outside our own
   * website and app, which do not allow paid places. Not part of the DTO, so
   * visitors cannot ask for it.
   */
  ignorePlans?: boolean;
}

export interface ProviderSearchService {
  search(params: SearchProvidersDto, options?: ProviderSearchOptions): Promise<ProviderSearchResult>;
}

export const PROVIDER_SEARCH_SERVICE = 'PROVIDER_SEARCH_SERVICE';
