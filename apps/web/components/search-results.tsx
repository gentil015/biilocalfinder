'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from '@/components/link';
import { Bookmark, List, LocateFixed, Map as MapIcon, SlidersHorizontal, X } from 'lucide-react';
import {
  searchApi,
  searchAssistApi,
  locationsApi,
  interactionsApi,
  isLoggedIn,
  type ProviderSearchItem,
  type SearchedTrade,
  type ParsedSearchResult,
  type SearchChip,
} from '@/lib/api';
import { ProviderCard } from '@/components/provider-card';
import { ProviderCardSkeleton } from '@/components/provider-card-skeleton';
import { SaveSearchButton } from '@/components/save-search-button';
import { CompareTray, useCompareSelection } from '@/components/compare-tray';
import { SearchResultsMap } from '@/components/search-results-map';
import { PlaceInput, ServiceInput } from '@/components/service-input';
import { FindSomeone } from '@/components/find-someone';
import { ENOUGH_PROVIDERS, GoogleBusinesses } from '@/components/google-businesses';
import { SearchedTrades } from '@/components/searched-trades';
import { EmptyState, ErrorState } from '@/components/ui/page';
import { trackSearch } from '@/lib/visit';
import { Sheet } from '@/components/ui/sheet';
import { useI18n } from '@/components/locale-provider';
import { useCurrency } from '@/components/currency-provider';
import type { MessageKey } from '@/lib/locales';

const RADIUS_OPTIONS_KM = [25, 50, 100];

/**
 * Price chips are only meaningful relative to the currency providers price
 * in. Rwanda (RWF) is the only live region today; the other entries keep the
 * filter sensible if a search is ever run against a waitlist-turned-live
 * region. Unknown currencies fall back to the RWF steps.
 */
const PRICE_FILTER_STEPS: Record<string, number[]> = {
  RWF: [30000, 50000],
  KES: [3000, 5000],
  UGX: [80000, 150000],
  TZS: [50000, 100000],
  BIF: [50000, 100000],
  CDF: [50000, 100000],
};

type SortOption =
  | 'recommended'
  | 'nearest'
  | 'highest_rated'
  | 'lowest_price'
  | 'most_experienced'
  | 'available_now';

const SORTS: { value: SortOption; label: string }[] = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'nearest', label: 'Nearest' },
  { value: 'highest_rated', label: 'Highest rated' },
  { value: 'lowest_price', label: 'Lowest price' },
  { value: 'most_experienced', label: 'Most experienced' },
  { value: 'available_now', label: 'Available now' },
];

function hasAiCriteria(chips: SearchChip[]): boolean {
  return chips.some((chip) => !(chip.key === 'urgency' && chip.value === 'normal'));
}

const sortOf = (value: string | null) => SORTS.find((option) => option.value === value)?.value;
const ratingOf = (value: string | null) => (Number(value) >= 3 && Number(value) <= 5 ? Number(value) : undefined);
const priceOf = (value: string | null) => (Number(value) > 0 ? Number(value) : undefined);

type Translate = (key: MessageKey, values?: Record<string, string | number>) => string;

/** One criterion the assistant understood. Values were checked against the real
 *  catalogue on the server; only the labels are translated here. */
function chipText(chip: SearchChip, t: Translate): string | null {
  switch (chip.key) {
    case 'service':
      return `${t('aiSearch.chipService')}: ${chip.value}`;
    case 'provider':
      return `${t('aiSearch.chipProvider')}: ${chip.value}`;
    case 'location':
      return `${t('aiSearch.chipLocation')}: ${chip.value}`;
    case 'urgency':
      return chip.value === 'urgent' ? t('aiSearch.urgencyUrgent') : t('aiSearch.urgencyNormal');
    case 'budget':
      return `${t('aiSearch.chipBudget')}: ${chip.value}`;
    case 'experience':
      return `${t('aiSearch.chipExperience')}: ${chip.value}`;
    case 'rating':
      return `${t('aiSearch.chipRating')}: ${chip.value}`;
    case 'verified':
      return t('aiSearch.chipVerified');
    case 'attribute':
      return `${chip.name}: ${chip.value}`;
    default:
      return null;
  }
}

/** The map costs data and memory, so it is only built where it is shown. */
function useWideScreen() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)');
    const update = () => setWide(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return wide;
}

export interface FirstResults {
  items: ProviderSearchItem[];
  total: number;
  trades?: SearchedTrade[];
  /** The place in the address, already looked up. */
  center?: { text: string; lat: number; lng: number; label: string };
}

/** `initial` is the first list, read on the server so a slow phone sees it at once. */
export function SearchResults({ initial = null }: { initial?: FirstResults | null }) {
  const searchParams = useSearchParams();
  const { t, locale, translateMessage: tr } = useI18n();
  const { formatMoney } = useCurrency();
  const compare = useCompareSelection();
  const urlQuery = searchParams.get('q') ?? '';
  const urlServiceId = searchParams.get('serviceId') ?? undefined;
  const urlCategoryId = searchParams.get('categoryId') ?? undefined;
  const urlLocation = searchParams.get('location') ?? '';
  const [query, setQuery] = useState(urlQuery);
  const [serviceId, setServiceId] = useState<string | undefined>(urlServiceId);
  const [categoryId, setCategoryId] = useState<string | undefined>(urlCategoryId);
  const [sort, setSort] = useState<SortOption>(() => sortOf(searchParams.get('sort')) ?? 'recommended');
  const [minRating, setMinRating] = useState<number | undefined>(() => ratingOf(searchParams.get('minRating')));
  const [maxPrice, setMaxPrice] = useState<number | undefined>(() => priceOf(searchParams.get('maxPrice')));
  const [verifiedOnly, setVerifiedOnly] = useState(searchParams.get('verifiedOnly') === '1');
  const [availableNow, setAvailableNow] = useState(searchParams.get('availableNow') === '1');
  const [filtersOpen, setFiltersOpen] = useState(false);
  // On a phone the results are a list or a map; on a computer they are both.
  const [view, setView] = useState<'list' | 'map'>('list');
  const [pinned, setPinned] = useState<string | null>(null);
  const wide = useWideScreen();
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locationText, setLocationText] = useState(urlLocation);
  const [locationCenter, setLocationCenter] = useState<{ lat: number; lng: number; label: string } | null>(initial?.center ?? null);
  // The words the current place was found with, so it is not looked up twice.
  const lookedUp = useRef(initial?.center?.text ?? '');
  const [locationLookup, setLocationLookup] = useState<'idle' | 'pending' | 'notfound' | 'error'>('idle');
  const [radiusKm, setRadiusKm] = useState<number | undefined>(25);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const fieldId = useId();

  // AI natural-language search. `ai=1` in the URL (set by the homepage AI
  // toggle) kicks off a parse of the sentence in `q`; while it is pending no
  // results request goes out — a sentence is not a keyword, searching with
  // it directly would just return nothing.
  //   ready      → parsed criteria are merged into every results request
  //   ready+empty→ the model read nothing usable: plain keyword fallback
  //   failed     → API/parse error: plain keyword fallback + a notice
  const [aiState, setAiState] = useState<'off' | 'pending' | 'ready' | 'failed'>('off');
  const [aiParsed, setAiParsed] = useState<ParsedSearchResult | null>(null);
  const aiParseStartedFor = useRef<string | null>(null);

  useEffect(() => setQuery(urlQuery), [urlQuery]);
  useEffect(() => setServiceId(urlServiceId), [urlServiceId]);
  useEffect(() => setCategoryId(urlCategoryId), [urlCategoryId]);
  useEffect(() => setLocationText(urlLocation), [urlLocation]);

  // The homepage "where" field arrives as text. Resolve it once (debounced)
  // to coordinates so it actually filters the results — previously it was
  // shown as a caption and silently ignored. Debounced so typing a city does
  // not fire a geocode request per keystroke.
  useEffect(() => {
    const text = locationText.trim();
    if (text && text === lookedUp.current) return;
    lookedUp.current = '';
    if (!text) {
      setLocationCenter(null);
      setLocationLookup('idle');
      return;
    }
    if (text.length < 2) {
      setLocationCenter(null);
      setLocationLookup('idle');
      return;
    }
    let cancelled = false;
    setLocationLookup('pending');
    const timer = window.setTimeout(() => {
      locationsApi
        .search(text)
        .then((results) => {
          if (cancelled) return;
          const first = results[0];
          if (!first) {
            setLocationCenter(null);
            setLocationLookup('notfound');
            return;
          }
          setLocationCenter({ lat: first.latitude, lng: first.longitude, label: first.label });
          setLocationLookup('idle');
        })
        .catch(() => {
          if (cancelled) return;
          setLocationCenter(null);
          setLocationLookup('error');
        });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [locationText]);

  useEffect(() => {
    const requestedSort = sortOf(searchParams.get('sort'));
    if (requestedSort) setSort(requestedSort);
    const requestedRating = ratingOf(searchParams.get('minRating'));
    if (requestedRating) setMinRating(requestedRating);
    const requestedPrice = priceOf(searchParams.get('maxPrice'));
    if (requestedPrice) setMaxPrice(requestedPrice);
    if (searchParams.get('verifiedOnly') === '1') setVerifiedOnly(true);
    if (searchParams.get('availableNow') === '1') setAvailableNow(true);
  }, [searchParams]);

  const [items, setItems] = useState<ProviderSearchItem[]>(initial?.items ?? []);
  const [total, setTotal] = useState(initial?.total ?? 0);
  const [trades, setTrades] = useState(initial?.trades ?? []);
  const [loading, setLoading] = useState(!initial);
  // The first request only brings the server's list up to date, out of sight.
  const quiet = useRef(Boolean(initial));
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  // Tracks the last keyword the request effect actually saw, so only typing is
  // debounced — filter changes and first paint stay instant.
  const lastRequestedQuery = useRef(query);

  const aiHasCriteria = !!aiParsed && hasAiCriteria(aiParsed.chips);

  function runAiSearch(sentence: string) {
    setAiState('pending');
    setAiParsed(null);
    searchAssistApi
      .parse({
        message: sentence,
        // Search Assist is still served in the three original languages; the
        // rest of the interface can be Swahili or Spanish, so fall back to
        // English for this request rather than sending an unsupported tag.
        language: locale === 'rw' || locale === 'fr' ? locale : 'en',
        lat: userLocation?.lat,
        lng: userLocation?.lng,
        radiusKm,
      })
      .then((res) => {
        setAiParsed(res);
        setAiState('ready');
        // Criteria will drive the search — the raw sentence leaves the
        // keyword box so the user can still narrow with their own words.
        if (res.chips.length > 0) setQuery('');
      })
      .catch(() => {
        setAiParsed(null);
        setAiState('failed');
      });
  }

  // Auto-parse once when arriving with ?ai=1 — the sentence to interpret is
  // the `q` that came along with it. The ref keeps React StrictMode's
  // double-invoked effects from burning a second (throttled) AI call.
  useEffect(() => {
    if (searchParams.get('ai') !== '1') return;
    const sentence = (searchParams.get('q') ?? '').trim();
    if (!sentence || aiParseStartedFor.current === sentence) return;
    aiParseStartedFor.current = sentence;
    runAiSearch(sentence);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    // Waiting on the AI parse — hold the loading state instead of firing a
    // keyword search for the full sentence.
    if (aiState === 'pending') {
      setLoading(true);
      setError(null);
      return;
    }

    let cancelled = false;

    // Parsed criteria apply when they exist; manual controls always win
    // over the AI's values (sort is always manual — the parser has none).
    const ai = aiState === 'ready' && aiHasCriteria ? aiParsed : null;

    // Typing is debounced by 300ms: one request when the user pauses, not one
    // per keystroke. On a slow or metered connection that is the difference
    // between a calm search box and a stream of cancelled requests. A filter
    // change (query unchanged) still applies immediately.
    const queryChanged = lastRequestedQuery.current !== query;
    lastRequestedQuery.current = query;
    const delay = queryChanged ? 300 : 0;

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      const refresh = quiet.current;
      quiet.current = false;
      if (!refresh) setLoading(true);
      setError(null);

      searchApi
        .providers({
          // The user's own keyword (if they typed one) narrows instead of the
          // AI's tokens; with an empty box the parsed keywords are used.
          q: (query || ai?.filters.q) || undefined,
          serviceId: serviceId ?? ai?.filters.serviceId,
          categoryId: categoryId ?? ai?.filters.categoryId,
          sort,
          minRating: minRating ?? ai?.filters.minRating,
          maxPrice: maxPrice ?? ai?.filters.maxPrice,
          verifiedOnly: verifiedOnly || ai?.filters.verifiedOnly || undefined,
          availableNow: availableNow || ai?.filters.availableNow || undefined,
          minPrice: ai?.filters.minPrice,
          minExperience: ai?.filters.minExperience,
          // Coordinates, in priority order: the searcher's own GPS fix, then
          // the city they typed (geocoded above), then the parsed AI city.
          lat: userLocation?.lat ?? locationCenter?.lat ?? ai?.filters.lat,
          lng: userLocation?.lng ?? locationCenter?.lng ?? ai?.filters.lng,
          radiusKm:
            userLocation || locationCenter
              ? (radiusKm ?? 25)
              : ai?.filters.radiusKm,
          attributes: ai?.attributes,
          limit: 20,
        })
        .then((res) => {
          if (cancelled) return;
          setItems(res.items);
          setTotal(res.total);
          setTrades(res.trades ?? []);
          // With a strict filter an empty list says nothing about who we have.
          if (!minRating && !maxPrice && !verifiedOnly && !availableNow) trackSearch([query || urlQuery, locationText.trim()].filter(Boolean).join(' – '), res.total);
        })
        .catch(() => !cancelled && !refresh && setError('Unable to load providers'))
        .finally(() => !cancelled && setLoading(false));
    }, delay);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    query,
    serviceId,
    categoryId,
    sort,
    minRating,
    maxPrice,
    verifiedOnly,
    availableNow,
    userLocation,
    locationCenter,
    radiusKm,
    aiState,
    aiParsed,
    aiHasCriteria,
    reloadKey,
  ]);

  function useMyLocation() {
    if (!navigator.geolocation) {
      setLocationError('Your browser cannot share your location.');
      return;
    }
    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        // A live GPS fix replaces a typed city so the UI and the request agree.
        setLocationText('');
        setLocationCenter(null);
        setLocationLookup('idle');
        setLocating(false);
      },
      () => {
        setLocationError('We could not get your location. Allow it in your browser, or type a place.');
        setLocating(false);
      },
      { timeout: 8000 },
    );
  }

  // Debounced — only records once the user pauses typing, never per
  // keystroke (spec §3: "do NOT track every tiny UI event").
  useEffect(() => {
    if (!query || !isLoggedIn()) return;
    const timeout = setTimeout(() => {
      interactionsApi.record({ type: 'SEARCH', metadata: { query } });
    }, 1000);
    return () => clearTimeout(timeout);
  }, [query]);

  /** Number of filters narrowing the result set — drives the badge on the
   *  mobile Filters button, so a user who has filtered always knows it. */
  // Price filters: thresholds are in the providers' pricing currency (API filters raw basePrice).
  // Labels are converted live to the user's display currency.
  const filterBaseCurrency = items[0]?.currency || 'RWF';
  const priceSteps = PRICE_FILTER_STEPS[filterBaseCurrency] ?? PRICE_FILTER_STEPS.RWF;
  const activeFilterCount =
    (serviceId ? 1 : 0) +
    (categoryId ? 1 : 0) +
    (minRating ? 1 : 0) +
    (maxPrice ? 1 : 0) +
    (verifiedOnly ? 1 : 0) +
    (availableNow ? 1 : 0) +
    // Radius only affects results once a real centre exists (GPS fix or a
    // geocoded city); counting the default 25 km made the mobile button say
    // "1 filter" before the user had touched anything.
    ((userLocation || locationCenter) && radiusKm ? 1 : 0);

  function clearFilters() {
    setServiceId(undefined);
    setCategoryId(undefined);
    setMinRating(undefined);
    setMaxPrice(undefined);
    setVerifiedOnly(false);
    setAvailableNow(false);
    setRadiusKm(25);
    setLocationText('');
    setLocationCenter(null);
    setLocationLookup('idle');
    setUserLocation(null);
    setLocationError(null);
    setSort('recommended');
  }

  /** Drop the AI criteria. The keyword box only needs clearing when it is
   *  still holding the unparsed sentence (failed parse or no criteria read);
   *  a sentence already replaced by the user's own refinement survives. */
  function clearAi() {
    const holdsSentence = aiState === 'failed' || (aiState === 'ready' && !aiHasCriteria);
    setAiState('off');
    setAiParsed(null);
    if (holdsSentence) setQuery('');
  }

  /** Full reset — used from the empty state, where the user wants ALL of it
   *  gone: manual filters, AI criteria, and the keyword box. */
  function clearAll() {
    clearFilters();
    clearAi();
    setQuery('');
  }

  function clearPlace() {
    setLocationText('');
    setLocationCenter(null);
    setLocationLookup('idle');
    setUserLocation(null);
  }

  // A strict filter makes our own list short: that is no reason to show strangers.
  const strict = Boolean(minRating || maxPrice || verifiedOnly || availableNow);
  const aiFilters = aiState === 'ready' && aiHasCriteria ? aiParsed?.filters : undefined;
  const moreOnGoogle = !loading && !error && !strict && total < ENOUGH_PROVIDERS && (
    <GoogleBusinesses
      search={{
        q: query || aiFilters?.q,
        serviceId: serviceId ?? aiFilters?.serviceId,
        categoryId: categoryId ?? aiFilters?.categoryId,
        lat: userLocation?.lat ?? locationCenter?.lat ?? aiFilters?.lat,
        lng: userLocation?.lng ?? locationCenter?.lng ?? aiFilters?.lng,
      }}
      need={query || urlQuery}
      place={locationText}
      askBii={items.length > 0}
      className="mt-8"
    />
  );

  const money = (value: number) => formatMoney(value, filterBaseCurrency, { maximumFractionDigits: 0 });
  const around = userLocation ? tr('your location') : locationCenter?.label;
  const pinnedProvider = items.find((item) => item.id === pinned);
  const toggles = [
    { label: tr('Verified'), on: verifiedOnly, press: () => setVerifiedOnly(!verifiedOnly) },
    { label: tr('Available today'), on: availableNow, press: () => setAvailableNow(!availableNow) },
    { label: tr('Rated 4 or more'), on: minRating === 4, press: () => setMinRating(minRating === 4 ? undefined : 4) },
    { label: `${tr('Under')} ${money(priceSteps[0])}`, on: maxPrice === priceSteps[0], press: () => setMaxPrice(maxPrice === priceSteps[0] ? undefined : priceSteps[0]) },
  ];

  const sortSelect = (id: string) => (
    <select id={id} value={sort} onChange={(e) => setSort(e.target.value as SortOption)} className="input">
      {SORTS.map((option) => (
        <option key={option.value} value={option.value}>
          {tr(option.label)}
        </option>
      ))}
    </select>
  );

  return (
    <main>
      <div className={`border-b border-ink-200 bg-surface ${view === 'map' ? 'max-lg:hidden' : ''}`}>
        <div className="page-shell py-5">
          <h1 className="page-title">{tr('Find a provider')}</h1>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <div className="relative">
              <label htmlFor={`${fieldId}-q`} className="label">{tr('Service or name')}</label>
              <ServiceInput id={`${fieldId}-q`} value={query} onChange={setQuery} placeholder={tr('e.g. plumber')} className="input !pr-12" />
              {query && (
                <button type="button" onClick={() => setQuery('')} aria-label={tr('Clear search')} className="icon-btn absolute bottom-0 right-0.5">
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              )}
            </div>
            <div>
              <label htmlFor={`${fieldId}-place`} className="label">{tr('Where?')}</label>
              <div className="flex gap-2">
                <div className="min-w-0 flex-1">
                  {userLocation ? (
                    <div className="flex h-11 items-center justify-between rounded-lg border border-ink-300 bg-surface pl-3.5 text-md text-ink-900">
                      {tr('Near your location')}
                      <button type="button" onClick={clearPlace} aria-label={tr('Stop using my location')} className="icon-btn">
                        <X className="h-5 w-5" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <PlaceInput id={`${fieldId}-place`} value={locationText} onChange={setLocationText} />
                  )}
                </div>
                {!userLocation && (
                  <button type="button" onClick={useMyLocation} disabled={locating} aria-label={tr('Use my location')} title={tr('Use my location')} className="btn-secondary !px-3">
                    <LocateFixed className={`h-5 w-5 ${locating ? 'animate-pulse' : ''}`} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>
          {(locationError || locationLookup === 'notfound' || locationLookup === 'error') && (
            <p className="error-text mt-2" role="alert">
              {tr(
                locationError ??
                  (locationLookup === 'notfound'
                    ? 'We could not find that place. Try a town or district, such as Kigali.'
                    : 'We could not look up that place. Try again, or use your location.'),
              )}
            </p>
          )}
        </div>
      </div>

      <div className="sticky top-14 z-30 border-b border-ink-200 bg-surface sm:top-16">
        <div className="page-shell scroll-x flex gap-2 py-2">
          <button type="button" onClick={() => setFiltersOpen(true)} className="btn-secondary shrink-0">
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            {tr('Filters')}
            {activeFilterCount > 0 && <span className="count-pill">{activeFilterCount}</span>}
          </button>
          {toggles.map((toggle) => (
            <button key={toggle.label} type="button" onClick={toggle.press} aria-pressed={toggle.on} className={`chip-interactive shrink-0 ${toggle.on ? 'chip-active' : ''}`}>
              {toggle.label}
            </button>
          ))}
          <div className="ml-auto hidden shrink-0 gap-2 lg:flex">
            <SaveSearchButton className="btn-ghost" />
            <Link href="/saved-searches" className="btn-ghost">
              <Bookmark className="h-5 w-5" aria-hidden="true" /> {tr('Saved searches')}
            </Link>
          </div>
        </div>
      </div>

      <div className="page-shell lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] lg:gap-6">
        <section aria-label={tr('Results')} className={`min-w-0 py-5 ${view === 'map' ? 'hidden lg:block' : ''}`}>
          {aiState !== 'off' && (
            <div className="surface-panel mb-5 p-4" aria-live="polite">
              {aiState === 'pending' && <p className="text-md font-semibold text-ink-900">{t('aiSearch.thinking')}</p>}
              {aiState === 'failed' && <p className="text-md text-ink-800">{t('aiSearch.failed')}</p>}
              {aiState === 'ready' && aiParsed && (
                <>
                  <p className="text-md text-ink-800">
                    {aiParsed.reply}
                    {aiParsed.skippedCount > 0 &&
                      t(aiParsed.skippedCount === 1 ? 'aiSearch.skipped' : 'aiSearch.skippedPlural', { count: aiParsed.skippedCount })}
                  </p>
                  {aiParsed.chips.length > 0 ? (
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {aiParsed.chips.map((chip, i) => {
                        const text = chipText(chip, t);
                        return text && <li key={`${chip.key}-${i}`} className="chip">{text}</li>;
                      })}
                    </ul>
                  ) : (
                    <p className="mt-1 text-sm text-ink-600">{t('aiSearch.noCriteria')}</p>
                  )}
                </>
              )}
              {aiState !== 'pending' && (
                <button type="button" onClick={clearAi} className="btn-link mt-1">
                  {t('aiSearch.clear')}
                </button>
              )}
            </div>
          )}

          {error ? (
            <ErrorState title={error} body="Check your internet and try again." onRetry={() => setReloadKey((key) => key + 1)} />
          ) : (
            <>
              <div className="mb-4 flex items-center justify-between gap-4">
                <p className="text-md text-ink-600" role="status">
                  {loading ? (
                    tr('Searching…')
                  ) : (
                    <>
                      <span className="tabular font-semibold text-ink-950">{total}</span> {tr(total === 1 ? 'provider' : 'providers')}
                      {around && !loading && ` · ${tr('near')} ${around}`}
                    </>
                  )}
                </p>
                <div className="hidden w-48 sm:block">
                  <label htmlFor={`${fieldId}-sort`} className="sr-only">{tr('Sort by')}</label>
                  {sortSelect(`${fieldId}-sort`)}
                </div>
              </div>

              {loading ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {[0, 1, 2, 3].map((i) => (
                    <ProviderCardSkeleton key={i} />
                  ))}
                </div>
              ) : items.length === 0 ? (
                <>
                {trades.length > 0 && !strict ? (
                  <>
                    <SearchedTrades trades={trades} />
                    <button type="button" onClick={clearAll} className="btn-ghost mt-3">{tr('Clear the search')}</button>
                  </>
                ) : (
                <EmptyState
                  title={tr('No provider matches this search')}
                  body={tr('Remove a filter or search a wider area. You can also post the job and let providers write to you.')}
                  action={
                    <div className="flex flex-wrap justify-center gap-2">
                      <Link href="/requests/new" className="btn-primary">{tr('Post your job')}</Link>
                      {(activeFilterCount > 0 || query || aiState !== 'off') && (
                        <button type="button" onClick={clearAll} className="btn-secondary">{tr('Clear the search')}</button>
                      )}
                      <Link href="/global" className="btn-ghost">{tr('Invite a provider')}</Link>
                    </div>
                  }
                />
                )}
                {moreOnGoogle}
                <FindSomeone key={query || urlQuery} need={query || urlQuery} place={locationText} className="mt-5" />
                </>
              ) : (
                <>
                  <ul className="grid gap-4 sm:grid-cols-2">
                    {items.map((provider, index) => (
                      <li key={provider.id}>
                        <ProviderCard provider={provider} compare={compare} first={index < 2} />
                      </li>
                    ))}
                  </ul>
                  <p className="meta-text mt-5">{tr('Prices are where each provider starts. Ask for a price to know the cost of your job.')}</p>
                  {moreOnGoogle}
                </>
              )}
            </>
          )}
        </section>

        {(wide || view === 'map') && (
          <aside
            aria-label={tr('Map')}
            className="relative -mx-4 h-[calc(100dvh-11.25rem-env(safe-area-inset-bottom))] sm:-mx-6 md:h-[calc(100dvh-7.75rem)] lg:sticky lg:top-[7.75rem] lg:mx-0 lg:my-5 lg:h-[calc(100dvh-9.5rem)]"
          >
            <div className="isolate h-full overflow-hidden border-ink-200 lg:rounded-2xl lg:border">
              <SearchResultsMap providers={items} userLocation={userLocation} onSelect={setPinned} />
            </div>
            {pinnedProvider && (
              <div className="absolute inset-x-3 bottom-3 z-10">
                <ProviderCard provider={pinnedProvider} shape="row" />
                <button type="button" onClick={() => setPinned(null)} aria-label={tr('Close')} className="icon-btn absolute right-0.5 top-0.5 z-10">
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            )}
          </aside>
        )}
      </div>

      {compare.ids.length === 0 && (items.length > 0 || view === 'map') && !(view === 'map' && pinnedProvider) && (
        <button
          type="button"
          onClick={() => {
            setView(view === 'map' ? 'list' : 'map');
            window.scrollTo({ top: 0 });
          }}
          className="btn fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-1/2 z-20 -translate-x-1/2 bg-home-night text-white shadow-xl md:bottom-6 lg:hidden dark:border dark:border-ink-300"
        >
          {view === 'map' ? <List className="h-5 w-5" aria-hidden="true" /> : <MapIcon className="h-5 w-5" aria-hidden="true" />}
          {view === 'map' ? tr('Show list') : tr('Show map')}
        </button>
      )}

      {filtersOpen && (
        <Sheet
          title={tr('Filters')}
          onClose={() => setFiltersOpen(false)}
          footer={
            <div className="flex gap-2">
              <button type="button" onClick={clearFilters} disabled={activeFilterCount === 0 && sort === 'recommended'} className="btn-secondary">
                {tr('Clear')}
              </button>
              <button type="button" onClick={() => setFiltersOpen(false)} className="btn-primary flex-1">
                {tr('Show results')} {!loading && !error && <span className="tabular">({total})</span>}
              </button>
            </div>
          }
        >
          <div className="space-y-6">
            <div>
              <label htmlFor={`${fieldId}-sort2`} className="label">{tr('Sort by')}</label>
              {sortSelect(`${fieldId}-sort2`)}
            </div>
            <Choice
              label={tr('Distance')}
              hint={around ? `${tr('From')} ${around}` : tr('Type a place or share your location first.')}
              options={RADIUS_OPTIONS_KM.map((km) => ({ value: km, label: `${km} km` }))}
              value={radiusKm}
              disabled={!around}
              onChange={(value) => setRadiusKm(value ?? 25)}
            />
            <Choice label={tr('Rating')} options={[3, 4, 4.5].map((value) => ({ value, label: `${value}+` }))} value={minRating} onChange={setMinRating} />
            <Choice
              label={tr('Starting price')}
              options={priceSteps.map((value) => ({ value, label: `${tr('Under')} ${money(value)}` }))}
              value={maxPrice}
              onChange={setMaxPrice}
            />
            <div className="border-t border-ink-200 pt-3">
              <label className="check-row">
                <input type="checkbox" checked={verifiedOnly} onChange={(e) => setVerifiedOnly(e.target.checked)} />
                <span>
                  {tr('Verified providers only')}
                  <span className="block text-sm text-ink-600">{tr('We checked their ID.')}</span>
                </span>
              </label>
              <label className="check-row">
                <input type="checkbox" checked={availableNow} onChange={(e) => setAvailableNow(e.target.checked)} />
                <span>{tr('Available today')}</span>
              </label>
            </div>
            <div className="flex flex-wrap gap-2 border-t border-ink-200 pt-5 lg:hidden">
              <SaveSearchButton />
              <Link href="/saved-searches" className="btn-ghost">{tr('Saved searches')}</Link>
            </div>
          </div>
        </Sheet>
      )}
      <CompareTray compare={compare} />
    </main>
  );
}

/** Pick one, or press it again to pick none. */
function Choice({
  label,
  hint,
  options,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  hint?: string;
  options: { value: number; label: string }[];
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  disabled?: boolean;
}) {
  return (
    <div role="group" aria-label={label}>
      <p className="label">{label}</p>
      {hint && <p className="-mt-1 mb-2 text-sm text-ink-600">{hint}</p>}
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            disabled={disabled}
            aria-pressed={!disabled && value === option.value}
            onClick={() => onChange(value === option.value ? undefined : option.value)}
            className={`chip-interactive disabled:opacity-50 ${!disabled && value === option.value ? 'chip-active' : ''}`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
