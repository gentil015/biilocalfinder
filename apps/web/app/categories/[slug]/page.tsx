'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ProviderCard } from '@/components/provider-card';
import { ProviderCardSkeleton } from '@/components/provider-card-skeleton';
import { useCurrency } from '@/components/currency-provider';
import { useI18n } from '@/components/locale-provider';
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/page';
import { searchApi, type ProviderSearchItem } from '@/lib/api';
import { MARKETPLACE_CATEGORIES } from '@/lib/marketplace';

type FilterValue = 'all' | 'top' | 'under30' | 'nearby';
type SortValue = 'recommended' | 'highest_rated' | 'most_popular' | 'nearest';

const SORTS: { value: SortValue; label: string }[] = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'highest_rated', label: 'Best rated' },
  { value: 'most_popular', label: 'Most reviews' },
  { value: 'nearest', label: 'Nearest' },
];

export default function CategoryPage() {
  const { slug } = useParams<{ slug: string }>();
  const category = MARKETPLACE_CATEGORIES.find((item) => item.slug === slug);
  const { translateMessage: tr } = useI18n();
  const { formatMoney } = useCurrency();
  const [providers, setProviders] = useState<ProviderSearchItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<FilterValue>('all');
  const [sort, setSort] = useState<SortValue>('recommended');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationNote, setLocationNote] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!category) return;
    let active = true;
    setProviders(null);
    setFailed(false);
    searchApi
      .providers({
        q: category.query,
        sort: filter === 'nearby' || sort === 'nearest' ? 'nearest' : sort === 'highest_rated' ? 'highest_rated' : 'recommended',
        maxPrice: filter === 'under30' ? 30000 : undefined,
        minRating: filter === 'top' ? 4.5 : undefined,
        lat: coords?.lat,
        lng: coords?.lng,
        radiusKm: coords ? 25 : undefined,
        limit: 24,
      })
      .then((result) => active && setProviders(result.items))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [category, coords, filter, sort]);

  useEffect(() => load(), [load]);

  // The position is asked for only when someone wants what is near them.
  const wantsNear = filter === 'nearby' || sort === 'nearest';
  useEffect(() => {
    if (!wantsNear || coords) return;
    if (!navigator.geolocation) {
      setLocationNote('This browser cannot share your location. Showing everyone.');
      return;
    }
    setLocationNote('Finding your location…');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({ lat: position.coords.latitude, lng: position.coords.longitude });
        setLocationNote(null);
      },
      () => setLocationNote('We could not get your location. Showing everyone.'),
      { timeout: 8000 },
    );
  }, [coords, wantsNear]);

  const shown = useMemo(() => {
    if (!providers || sort !== 'most_popular') return providers;
    return [...providers].sort((a, b) => b.reviewCount - a.reviewCount || b.rating - a.rating);
  }, [providers, sort]);

  if (!category) {
    return (
      <main className="page-narrow py-6 md:py-10">
        <PageHeader title="We do not have this category" />
        <EmptyState
          title="Look for the service instead"
          body="Search by the job you need done, such as plumbing or cleaning."
          action={<Link href="/search" className="btn-primary">{tr('Search services')}</Link>}
        />
      </main>
    );
  }

  return (
    <main className="page-shell py-6 md:py-10">
      <PageHeader title={category.name} description={category.hint} back={{ href: '/search', label: 'All services' }} />

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="scroll-x flex gap-2" role="group" aria-label={tr('Filter')}>
          {(
            [
              ['all', tr('All')],
              ['top', tr('Rated 4.5 or more')],
              ['under30', `${tr('Under')} ${formatMoney(30000, 'RWF')}`],
              ['nearby', tr('Near me')],
            ] as [FilterValue, string][]
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              aria-pressed={filter === value}
              className={`shrink-0 ${filter === value ? 'chip-active' : 'chip-interactive'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="flex shrink-0 items-center gap-2 text-md text-ink-700">
          <span className="whitespace-nowrap">{tr('Sort')}</span>
          <select value={sort} onChange={(event) => setSort(event.target.value as SortValue)} className="sm:!w-auto">
            {SORTS.map((option) => (
              <option key={option.value} value={option.value}>{tr(option.label)}</option>
            ))}
          </select>
        </label>
      </div>

      {wantsNear && locationNote && <p className="alert alert-info mb-5" role="status">{tr(locationNote)}</p>}

      {failed ? (
        <ErrorState title="We could not load providers." onRetry={load} />
      ) : !shown ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" role="status" aria-label={tr('Loading providers')}>
          {[0, 1, 2, 3].map((item) => <ProviderCardSkeleton key={item} />)}
        </div>
      ) : shown.length === 0 ? (
        <EmptyState
          title="No provider matches yet"
          body="Remove the filter, or describe the job and let providers come to you."
          action={
            <div className="flex flex-wrap gap-2">
              {filter !== 'all' && (
                <button type="button" onClick={() => setFilter('all')} className="btn-primary">{tr('Show everyone')}</button>
              )}
              <Link href="/requests/new" className="btn-secondary">{tr('Describe my job')}</Link>
            </div>
          }
        />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((provider) => (
            <li key={provider.id}><ProviderCard provider={provider} /></li>
          ))}
        </ul>
      )}
    </main>
  );
}
