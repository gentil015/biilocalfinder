'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  MapPin,
  SlidersHorizontal,
  Sparkles,
  Users,
} from 'lucide-react';
import { MarketplaceProfessionalCard } from '@/components/marketplace/marketplace-professional-card';
import { offeringsApi, searchApi, type ProviderSearchItem } from '@/lib/api';
import { MARKETPLACE_CATEGORIES, isVerified } from '@/lib/marketplace';
import { formatCurrency } from '@/lib/format';
import { useI18n } from '@/components/locale-provider';

type LoadState = 'loading' | 'ready' | 'error';
type FilterValue = 'all' | 'top' | 'under30' | 'nearby';
type SortValue = 'recommended' | 'highest_rated' | 'most_popular' | 'recent';

const SORTS: { value: SortValue; label: string }[] = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'highest_rated', label: 'Top Rated' },
  { value: 'most_popular', label: 'Most Popular' },
  { value: 'recent', label: 'Recently Active' },
];

export default function CategoryPage() {
  const params = useParams<{ slug: string }>();
  const slug = typeof params.slug === 'string' ? params.slug : '';
  const category = MARKETPLACE_CATEGORIES.find((item) => item.slug === slug);
  const { displayCurrency } = useI18n();

  const [providers, setProviders] = useState<ProviderSearchItem[] | null>(null);
  const [offerings, setOfferings] = useState<any[] | null>(null);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [filter, setFilter] = useState<FilterValue>('all');
  const [sort, setSort] = useState<SortValue>('recommended');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!category) return;
    let active = true;
    setLoadState('loading');

    const querySort: 'recommended' | 'highest_rated' | 'nearest' =
      sort === 'highest_rated' ? 'highest_rated' : sort === 'recent' ? 'recommended' : 'recommended';
    const nearbySort = filter === 'nearby' || sort === 'recent' ? 'nearest' : querySort;

    Promise.allSettled([
      searchApi.providers({
        q: category.query,
        sort: nearbySort,
        maxPrice: filter === 'under30' ? 30000 : undefined,
        minRating: filter === 'top' ? 4.5 : undefined,
        lat: coords?.lat,
        lng: coords?.lng,
        radiusKm: coords ? 25 : undefined,
        limit: 24,
      }),
      offeringsApi.listPublic({ q: category.query, limit: 60 }),
    ]).then(([providersResult, offeringsResult]) => {
      if (!active) return;
      if (providersResult.status === 'fulfilled') {
        setProviders(providersResult.value.items);
        setLoadState('ready');
      } else {
        setProviders([]);
        setLoadState('error');
      }
      setOfferings(offeringsResult.status === 'fulfilled' ? offeringsResult.value : []);
    });

    return () => {
      active = false;
    };
  }, [category, coords, filter, sort]);

  useEffect(() => load(), [load]);

  useEffect(() => {
    if (filter !== 'nearby' || coords) return;
    if (!navigator.geolocation) {
      setLocationError('Location is not supported in this browser.');
      return;
    }
    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({ lat: position.coords.latitude, lng: position.coords.longitude });
        setLocating(false);
      },
      () => {
        setLocationError('Location access was declined. Showing all category professionals.');
        setLocating(false);
      },
      { timeout: 8000 },
    );
  }, [coords, filter]);

  const visibleProviders = useMemo(() => {
    if (!providers) return null;
    let items = [...providers];

    if (filter === 'top') items = items.filter((p) => p.rating >= 4.5);
    if (filter === 'under30') items = items.filter((p) => p.startingPrice != null && p.startingPrice <= 30000);

    if (sort === 'highest_rated') items.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
    if (sort === 'most_popular') items.sort((a, b) => b.reviewCount - a.reviewCount || b.rating - a.rating);
    if (sort === 'recent') items.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));

    return items;
  }, [filter, providers, sort]);

  if (!category) {
    return (
      <main className="page-shell py-16">
        <div className="empty-state">
          <p className="font-bold text-ink-950">Category not found</p>
          <p className="mt-1 text-sm text-ink-500">Browse all services to find trusted professionals.</p>
          <Link href="/search" className="btn-primary mt-4">Explore services</Link>
        </div>
      </main>
    );
  }

  const verifiedCount = visibleProviders?.filter((provider) => isVerified(provider)).length ?? 0;

  return (
    <main className="bg-canvas pb-8">
      <section className="border-b border-ink-200/70 bg-surface">
        <div className="page-shell py-4 md:py-8">
          <div className="flex items-center justify-between gap-3">
            <Link href="/" aria-label="Back to home" className="icon-btn h-10 w-10 rounded-full border border-ink-200 bg-surface">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-700">Category</p>
              <h1 className="truncate font-display text-[26px] font-extrabold tracking-[-0.03em] text-ink-950 md:text-4xl">
                {category.name}
              </h1>
            </div>
            <Link href="/search" aria-label="Open filters" className="icon-btn h-10 w-10 rounded-full border border-ink-200 bg-surface">
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-4 hidden overflow-hidden rounded-[28px] md:block">
            <div className="relative h-44 lg:h-52">
              <Image src={category.image} alt="" fill sizes="100vw" className="object-cover" />
              <div className="absolute inset-0 bg-gradient-to-r from-home-night/75 via-home-night/35 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6">
                <p className="text-sm font-bold text-home-mint">{category.hint}</p>
                <p className="mt-1 max-w-lg text-sm text-white/80">
                  Compare verified local professionals for {category.name.toLowerCase()} services near you.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 flex snap-x gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {[
              { value: 'all', label: 'All' },
              { value: 'top', label: 'Top Rated' },
              { value: 'under30', label: `Under ${formatCurrency(30000, displayCurrency)}` },
              { value: 'nearby', label: 'Nearby' },
            ].map((item) => {
              const active = filter === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setFilter(item.value as FilterValue)}
                  aria-pressed={active}
                  className={`shrink-0 rounded-full border px-4 py-2 text-sm font-bold transition ${
                    active
                      ? 'border-brand-700 bg-brand-700 text-white shadow-sm dark:text-home-night'
                      : 'border-ink-200 bg-canvas text-ink-700 hover:border-brand-300 hover:text-brand-800'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="page-shell py-6 md:py-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-extrabold tracking-tight text-ink-950">Top Professionals</h2>
            <p className="mt-1 text-sm text-ink-500">
              {loadState === 'loading'
                ? 'Finding professionals…'
                : `${visibleProviders?.length ?? 0} ${visibleProviders?.length === 1 ? 'professional' : 'professionals'}${verifiedCount ? ` · ${verifiedCount} verified` : ''}`}
            </p>
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-ink-500">
            <span className="font-medium">Sort</span>
            <span className="relative">
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value as SortValue)}
                className="appearance-none rounded-xl border border-ink-200 bg-surface py-2 pl-3 pr-8 text-sm font-bold text-ink-800"
              >
                {SORTS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden="true" />
            </span>
          </label>
        </div>

        {filter === 'nearby' && (locating || locationError) && (
          <div className="mt-4 rounded-2xl border border-brand-100 bg-brand-50/60 px-4 py-3 text-sm text-brand-900">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              {locating ? 'Finding professionals near you…' : locationError}
            </div>
          </div>
        )}

        {loadState === 'error' && (
          <div className="empty-state mt-6" role="alert">
            <Sparkles className="h-5 w-5 text-brand-700" aria-hidden="true" />
            <p className="mt-3 font-bold text-ink-950">We could not load professionals</p>
            <p className="mt-1 text-sm text-ink-500">Please try again.</p>
            <button type="button" onClick={load} className="btn-primary btn-sm mt-4">Try again</button>
          </div>
        )}

        {loadState === 'loading' && (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((item) => (
              <div key={item} className="rounded-[28px] border border-ink-200 bg-surface p-5">
                <div className="flex gap-3">
                  <div className="skeleton h-14 w-14 rounded-2xl" />
                  <div className="flex-1 space-y-2">
                    <div className="skeleton h-4 w-2/3" />
                    <div className="skeleton h-3 w-1/3" />
                  </div>
                </div>
                <div className="skeleton mt-5 h-3 w-1/2" />
                <div className="skeleton mt-3 h-3 w-full" />
                <div className="skeleton mt-6 h-10 w-full rounded-xl" />
              </div>
            ))}
          </div>
        )}

        {loadState === 'ready' && visibleProviders?.length === 0 && (
          <div className="empty-state mt-6">
            <Users className="h-5 w-5 text-brand-700" aria-hidden="true" />
            <p className="mt-3 font-bold text-ink-950">No professionals match this filter</p>
            <p className="mt-1 text-sm text-ink-500">Try a different filter or browse all {category.name.toLowerCase()} providers.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => setFilter('all')} className="btn-secondary btn-sm">Clear filter</button>
              <Link href={`/search?q=${encodeURIComponent(category.query)}`} className="btn-primary btn-sm">Browse all</Link>
            </div>
          </div>
        )}

        {loadState === 'ready' && visibleProviders && visibleProviders.length > 0 && (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visibleProviders.map((provider) => (
              <MarketplaceProfessionalCard
                key={provider.id}
                provider={provider}
                offerings={offerings}
                categoryHint={category.name}
                booking
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
