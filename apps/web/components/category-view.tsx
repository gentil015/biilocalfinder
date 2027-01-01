'use client';

import Link from '@/components/link';
import { MessageCircleQuestion } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ProviderCard } from '@/components/provider-card';
import { ProviderCardSkeleton } from '@/components/provider-card-skeleton';
import { useCurrency } from '@/components/currency-provider';
import { useI18n, useLocalPath } from '@/components/locale-provider';
import { FindSomeone } from '@/components/find-someone';
import { ENOUGH_PROVIDERS, GoogleBusinesses } from '@/components/google-businesses';
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/page';
import { ServicePrices } from '@/components/price-guide';
import { searchApi, type GuidePrice, type ProviderSearchItem } from '@/lib/api';
import { ServiceLinks } from '@/components/service-list';
import { trackSearch } from '@/lib/visit';
import type { ServiceJob } from '@/lib/service-data';
import type { ServicePage } from '@/lib/service-pages';

type FilterValue = 'all' | 'top' | 'under30' | 'nearby';
type SortValue = 'recommended' | 'highest_rated' | 'most_popular' | 'nearest';

const SORTS: { value: SortValue; label: string }[] = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'highest_rated', label: 'Best rated' },
  { value: 'most_popular', label: 'Most reviews' },
  { value: 'nearest', label: 'Nearest' },
];

const ANSWERS = [
  { q: 'What does it cost?', a: 'Each provider sets their own price. Asking is free, and you see the price before you agree to anything.' },
  { q: 'Are the providers checked?', a: 'The Verified mark means our team checked an ID document. We do not test how well someone works, so read the reviews too.' },
  { q: 'How do I pay?', a: 'You agree the price together and pay the provider directly, not on this site.' },
  { q: 'What if the provider does not come?', a: 'If you booked here, tell us within 7 days. We help you find another provider, for free.' },
  { q: 'What if I find nobody?', a: 'Describe your job. Providers can see it and send you a price.' },
];

/** One service: who does it, what to ask them, and how it works. The server sends the first list. */
export function CategoryView({
  page,
  categoryId,
  initialProviders,
  jobs,
  prices,
}: {
  page: ServicePage;
  categoryId?: string;
  initialProviders: ProviderSearchItem[] | null;
  jobs: ServiceJob[];
  prices: GuidePrice[];
}) {
  const { translateMessage: tr } = useI18n();
  const to = useLocalPath();
  const { formatMoney } = useCurrency();
  const [providers, setProviders] = useState(initialProviders);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<FilterValue>('all');
  const [sort, setSort] = useState<SortValue>('recommended');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationNote, setLocationNote] = useState<string | null>(null);

  const load = useCallback(() => {
    let active = true;
    setProviders(null);
    setFailed(false);
    searchApi
      .providers({
        ...(categoryId ? { categoryId } : { q: page.name }),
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
  }, [categoryId, page.name, coords, filter, sort]);

  // The first list came with the page.
  const served = useRef(initialProviders !== null);
  useEffect(() => {
    if (served.current) {
      served.current = false;
      return;
    }
    return load();
  }, [load]);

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

  const everyone = filter === 'all' && !coords ? providers?.length : undefined;
  useEffect(() => {
    if (everyone !== undefined) trackSearch(page.name, everyone);
  }, [everyone, page.name]);

  const shown = useMemo(() => {
    if (!providers || sort !== 'most_popular') return providers;
    return [...providers].sort((a, b) => b.reviewCount - a.reviewCount || b.rating - a.rating);
  }, [providers, sort]);

  const moreOnGoogle = !failed && everyone !== undefined && everyone < ENOUGH_PROVIDERS && (
    <GoogleBusinesses search={{ categoryId }} need={tr(page.name)} askBii={Boolean(shown?.length) || filter !== 'all'} className="mt-8" />
  );

  return (
    <main className="page-shell py-6 md:py-10">
      <PageHeader title={page.title} description={page.intro} back={{ href: to('/categories'), label: 'All services' }} />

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
        <>
        <EmptyState
          title={filter === 'all' ? 'No provider here yet' : 'No provider matches yet'}
          body={filter === 'all' ? 'Describe your job. Providers can see it and send you a price.' : 'Remove the filter, or describe the job and let providers come to you.'}
          action={
            <div className="flex flex-wrap gap-2">
              {filter !== 'all' && (
                <button type="button" onClick={() => setFilter('all')} className="btn-primary">{tr('Show everyone')}</button>
              )}
              <Link href="/requests/new" className="btn-secondary">{tr('Describe my job')}</Link>
            </div>
          }
        />
        {moreOnGoogle}
        {filter === 'all' && <FindSomeone need={tr(page.name)} className="mt-5" />}
        </>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((provider) => (
            <li key={provider.id}><ProviderCard provider={provider} /></li>
          ))}
        </ul>
      )}
      {shown && shown.length > 0 && moreOnGoogle}

      {jobs.length > 0 && (
        <section aria-labelledby="jobs-heading" className="mt-12 md:mt-16">
          <h2 id="jobs-heading" className="section-title">{tr('Jobs you can ask for')}</h2>
          <p className="body-text mt-1">{tr('Choose one to describe it and get a price for free.')}</p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {jobs.map((job) => (
              <li key={job.id}>
                <Link href={`/requests/new?serviceId=${job.id}`} prefetch={false} rel="nofollow" className="chip-interactive">{tr(job.name)}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ServicePrices prices={prices} />

      <div className="mt-12 grid gap-10 md:mt-16 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-14">
        <section aria-labelledby="ask-heading" className="h-fit rounded-3xl bg-ink-100 p-6">
          <h2 id="ask-heading" className="section-title">{tr('Ask before you agree')}</h2>
          <ul className="mt-4 space-y-3 text-md text-ink-800">
            {page.ask.map((question) => (
              <li key={question} className="flex gap-3">
                <MessageCircleQuestion className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                {tr(question)}
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="know-heading">
          <h2 id="know-heading" className="section-title">{tr('Good to know')}</h2>
          <dl className="mt-4 grid gap-x-10 gap-y-6 sm:grid-cols-2">
            {ANSWERS.map(({ q, a }) => (
              <div key={q}>
                <dt className="card-title">{tr(q)}</dt>
                <dd className="body-text mt-1">{tr(a)}</dd>
              </div>
            ))}
          </dl>
          <Link href="/requests/new" className="btn-primary mt-6">{tr('Describe my job')}</Link>
        </section>
      </div>

      <section aria-labelledby="other-heading" className="mt-12 md:mt-16">
        <h2 id="other-heading" className="section-title mb-5">{tr('Other services')}</h2>
        <ServiceLinks except={page.slug} />
      </section>
    </main>
  );
}
