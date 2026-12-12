'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Check,
  Clock3,
  MapPin,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { interactionsApi, isLoggedIn, servicesApi } from '@/lib/api';
import { MARKETPLACE_CATEGORIES } from '@/lib/marketplace';
import { useI18n } from '@/components/locale-provider';

const RECENT_KEY = 'bii_recent_searches';
const FALLBACK_SUGGESTIONS = MARKETPLACE_CATEGORIES.map((category) => category.name);

type SortValue = 'recommended' | 'highest_rated' | 'lowest_price' | 'available_now';

type SearchFilters = {
  location: string;
  sort: SortValue;
  minRating?: number;
  maxPrice?: number;
  verifiedOnly: boolean;
  availableNow: boolean;
};

const DEFAULT_FILTERS: SearchFilters = {
  location: '',
  sort: 'recommended',
  verifiedOnly: false,
  availableNow: false,
};

export function HeroSearch({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const { translateMessage } = useI18n();
  const uid = useId();
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<SearchFilters>(DEFAULT_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [popular, setPopular] = useState<string[]>(FALLBACK_SUGGESTIONS);
  const [recent, setRecent] = useState<string[]>([]);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(RECENT_KEY);
      if (saved) setRecent(JSON.parse(saved).slice(0, 5));
    } catch {
      setRecent([]);
    }

    servicesApi
      .list()
      .then((list: any[]) => {
        const names = (list ?? []).map((service) => service?.name).filter(Boolean);
        if (names.length) setPopular(names.slice(0, 8));
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    return () => {
      if (blurTimer.current) clearTimeout(blurTimer.current);
    };
  }, []);

  const matches = query.trim()
    ? popular.filter((item) => item.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 5)
    : [];

  function remember(value: string) {
    const next = [value, ...recent.filter((item) => item.toLowerCase() !== value.toLowerCase())].slice(0, 5);
    setRecent(next);
    try {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // Storage can be disabled; the search still works without history.
    }
  }

  function go(value: string, nextFilters: SearchFilters = filters) {
    const clean = value.trim();
    const qs = new URLSearchParams();
    if (clean) qs.set('q', clean);
    if (nextFilters.location.trim()) qs.set('location', nextFilters.location.trim());
    if (nextFilters.minRating) qs.set('minRating', String(nextFilters.minRating));
    if (nextFilters.maxPrice) qs.set('maxPrice', String(nextFilters.maxPrice));
    if (nextFilters.verifiedOnly) qs.set('verifiedOnly', '1');
    if (nextFilters.availableNow) qs.set('availableNow', '1');
    if (nextFilters.sort !== 'recommended') qs.set('sort', nextFilters.sort);

    if (clean && isLoggedIn()) {
      void interactionsApi.record({ type: 'SEARCH', metadata: { query: clean } });
    }
    if (clean) remember(clean);
    setSuggestionsOpen(false);
    setFiltersOpen(false);
    router.push(`/search${qs.toString() ? `?${qs.toString()}` : ''}`);
  }

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    go(query);
  }

  const inputId = `hero-search-${uid}`;
  const listboxId = `hero-search-suggestions-${uid}`;
  const optionId = (index: number) => `${listboxId}-option-${index}`;
  const listOpen = suggestionsOpen && matches.length > 0;

  function onInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!listOpen) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % matches.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => (index <= 0 ? matches.length - 1 : index - 1));
    } else if (event.key === 'Enter' && activeIndex >= 0 && matches[activeIndex]) {
      event.preventDefault();
      go(matches[activeIndex]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setSuggestionsOpen(false);
      setActiveIndex(-1);
    }
  }

  return (
    <div className={`relative w-full ${compact ? '' : 'max-w-2xl'}`}>
      <form onSubmit={onSubmit} role="search" aria-label={translateMessage('Search for services')}>
        <div className="flex items-center gap-2 rounded-[24px] border border-ink-200/80 bg-surface p-2 shadow-[0_18px_45px_-30px_rgba(6,78,59,0.45)] focus-within:border-brand-300 focus-within:ring-4 focus-within:ring-brand-500/10">
          <label htmlFor={inputId} className="sr-only">
            {translateMessage('Search for services, professionals...')}
          </label>
          <div className="flex min-w-0 flex-1 items-center gap-2.5 pl-2">
            <Search className="h-5 w-5 shrink-0 text-brand-700" aria-hidden="true" />
            <input
              id={inputId}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setSuggestionsOpen(true);
                setActiveIndex(-1);
              }}
              onFocus={() => setSuggestionsOpen(true)}
              onBlur={() => {
                blurTimer.current = setTimeout(() => setSuggestionsOpen(false), 150);
              }}
              onKeyDown={onInputKeyDown}
              role="combobox"
              aria-expanded={listOpen}
              aria-controls={listboxId}
              aria-autocomplete="list"
              aria-activedescendant={listOpen && activeIndex >= 0 ? optionId(activeIndex) : undefined}
              placeholder={translateMessage('Search for services, professionals...')}
              autoComplete="off"
              className="bare-input min-w-0 flex-1 py-2 text-[15px] font-medium text-ink-900 placeholder:font-normal placeholder:text-ink-400"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setSuggestionsOpen(false);
                }}
                aria-label={translateMessage('Clear search')}
                className="icon-btn h-8 w-8 shrink-0 rounded-full"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setFiltersOpen((open) => !open)}
            aria-expanded={filtersOpen}
            aria-controls={`${uid}-filters`}
            aria-label={translateMessage('Search filters')}
            className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border transition ${
              filtersOpen
                ? 'border-brand-700 bg-brand-700 text-white dark:text-home-night'
                : 'border-ink-200 bg-canvas text-brand-700 hover:border-brand-300 hover:bg-brand-50'
            }`}
          >
            <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="submit"
            aria-label={translateMessage('Search')}
            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-700 text-white shadow-sm transition hover:bg-brand-800 active:bg-brand-900 dark:text-home-night"
          >
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {listOpen && (
          <ul
            id={listboxId}
            className="absolute left-2 right-2 z-30 mt-2 overflow-hidden rounded-2xl border border-ink-200 bg-surface p-1.5 shadow-xl md:left-0 md:right-0"
            role="listbox"
            aria-label={translateMessage('Search suggestions')}
          >
            {matches.map((item, index) => (
              <li key={item} id={optionId(index)} role="option" aria-selected={index === activeIndex}>
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => go(item)}
                  tabIndex={-1}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${
                    index === activeIndex
                      ? 'bg-brand-50 text-brand-900'
                      : 'text-ink-800 hover:bg-brand-50 hover:text-brand-900'
                  }`}
                >
                  <Search className="h-4 w-4 text-brand-600" aria-hidden="true" />
                  {item}
                </button>
              </li>
            ))}
          </ul>
        )}

        {filtersOpen && (
          <div
            id={`${uid}-filters`}
            className="animate-fade-up mt-2 rounded-[24px] border border-ink-200 bg-surface p-4 shadow-lg"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-ink-950">Refine your search</p>
              <button
                type="button"
                onClick={() => setFilters(DEFAULT_FILTERS)}
                className="text-xs font-bold text-brand-700 underline-offset-4 hover:underline"
              >
                Reset
              </button>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-ink-600">Location</span>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-700" aria-hidden="true" />
                  <input
                    value={filters.location}
                    onChange={(event) => setFilters((prev) => ({ ...prev, location: event.target.value }))}
                    placeholder="City or area"
                    className="w-full rounded-xl border border-ink-200 bg-canvas pl-9 pr-3 py-2.5 text-sm"
                  />
                </div>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-ink-600">Sort by</span>
                <select
                  value={filters.sort}
                  onChange={(event) => setFilters((prev) => ({ ...prev, sort: event.target.value as SortValue }))}
                  className="w-full rounded-xl border border-ink-200 bg-canvas px-3 py-2.5 text-sm"
                >
                  <option value="recommended">Recommended</option>
                  <option value="highest_rated">Top Rated</option>
                  <option value="lowest_price">Lowest price</option>
                  <option value="available_now">Available now</option>
                </select>
              </label>
            </div>

            <div className="mt-4">
              <p className="text-xs font-semibold text-ink-600">Minimum rating</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {[4, 4.5].map((rating) => (
                  <button
                    key={rating}
                    type="button"
                    onClick={() =>
                      setFilters((prev) => ({ ...prev, minRating: prev.minRating === rating ? undefined : rating }))
                    }
                    aria-pressed={filters.minRating === rating}
                    className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                      filters.minRating === rating
                        ? 'border-brand-700 bg-brand-700 text-white dark:text-home-night'
                        : 'border-ink-200 bg-canvas text-ink-600 hover:border-brand-300'
                    }`}
                  >
                    <StarIcon /> {rating}+
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-4">
              <Toggle
                checked={filters.verifiedOnly}
                onChange={(checked) => setFilters((prev) => ({ ...prev, verifiedOnly: checked }))}
                label="Verified only"
              />
              <Toggle
                checked={filters.availableNow}
                onChange={(checked) => setFilters((prev) => ({ ...prev, availableNow: checked }))}
                label="Available today"
              />
            </div>

            <button type="submit" className="btn-primary mt-4 w-full rounded-[14px]">
              Apply filters <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </form>

      <div className="mt-3 space-y-2.5">
        {recent.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-ink-400">
              <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
              Recent
            </span>
            {recent.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => go(item)}
                className="rounded-full border border-ink-200 bg-surface/70 px-3 py-1.5 text-xs font-semibold text-ink-600 transition hover:border-brand-300 hover:text-brand-800"
              >
                {item}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-ink-400">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Popular
          </span>
          {popular.slice(0, 5).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => go(item)}
              className="rounded-full border border-home-mist bg-home-mist px-3 py-1.5 text-xs font-semibold text-brand-800 transition hover:border-brand-300 hover:bg-brand-50"
            >
              {item}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink-700">
      <span
        className={`flex h-5 w-5 items-center justify-center rounded-md border transition ${
          checked ? 'border-brand-700 bg-brand-700 text-white dark:text-home-night' : 'border-ink-300 bg-surface'
        }`}
      >
        {checked && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
      </span>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="sr-only" />
      {label}
    </label>
  );
}

function StarIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 fill-rating-400 text-rating-400" aria-hidden="true">
      <path d="M10 1.8l2.5 5.1 5.6.8-4 4 .9 5.6-5-2.7-5 2.7.9-5.6-4-4 5.6-.8z" />
    </svg>
  );
}
