import { ProviderSearchResultItem } from '../search/provider-search.interface';
import { SearchChip, SearchFilters } from '../search-assist/search-assist.service';
import { SearchAssistLanguage } from '../search-assist/search-assist.interface';

// Availability summary attached by AvailabilityService, exactly like the
// shape GET /search/providers returns (see SearchController).
export interface FindForMeAvailability {
  paused: boolean;
  availableToday: boolean;
  availableTomorrow: boolean;
  nextAvailableDate: string | null;
  nextAvailableLabel: string;
}

export interface FindForMeProvider extends ProviderSearchResultItem {
  availability: FindForMeAvailability | null;
}

export interface FindForMeResult {
  reply: string;
  language: SearchAssistLanguage;
  /** What the AI understood, as display-only criteria pills. */
  criteria: SearchChip[];
  /** Structured filters actually sent to the marketplace search. */
  filters: SearchFilters;
  attributes?: Record<string, string>;
  total: number;
  page: number;
  limit: number;
  providers: FindForMeProvider[];
  /**
   * Real providers returned by a relaxed version of the search when the
   * exact request matched nothing. Never fabricated: these are actual rows,
   * clearly labelled as broader matches.
   */
  alternatives: FindForMeProvider[];
  /** Localized next steps when there is no exact match. */
  suggestions: string[];
  /** Service the conversation resolved to, so the client can post a request. */
  serviceId?: string;
  serviceLabel?: string;
  /** True when the results came from the exact request (not the relaxed one). */
  exact: boolean;
}
