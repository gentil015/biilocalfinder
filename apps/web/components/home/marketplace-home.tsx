'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Cake,
  Camera,
  ChevronRight,
  ClipboardList,
  Droplets,
  Music,
  PaintRoller,
  Search,
  Sparkles,
  UtensilsCrossed,
  Wrench,
  Zap,
  CalendarHeart,
  type LucideIcon,
} from 'lucide-react';
import { useSession } from '@/components/auth-provider';
import { useI18n } from '@/components/locale-provider';
import { HeroSearch } from '@/components/home/hero-search';
import { ProviderCard } from '@/components/provider-card';
import { ProviderCardSkeleton } from '@/components/provider-card-skeleton';
import { requestJourney } from '@/components/request-journey';
import { categoriesApi, requestsApi, searchApi, type ProviderSearchItem } from '@/lib/api';
import { formatServiceTitle } from '@/lib/format';
import { leafCategories } from '@/lib/categories';

const CATEGORY_ICONS: [RegExp, LucideIcon][] = [
  [/clean/i, Sparkles],
  [/plumb/i, Droplets],
  [/electric/i, Zap],
  [/paint/i, PaintRoller],
  [/photo|video/i, Camera],
  [/cater|food/i, UtensilsCrossed],
  [/dj|music/i, Music],
  [/decor/i, Cake],
  [/event|wedding/i, CalendarHeart],
];

const HOW_IT_WORKS = [
  { title: 'Say what you need', body: 'Search for a provider, or describe the job and let providers come to you.' },
  { title: 'Compare offers', body: 'Providers send you a price. Check their reviews and ask questions first.' },
  { title: 'Choose one', body: 'Accept the offer you like. You pay the provider directly, not on this site.' },
];

/** Home repairs are looked for far more often than events, so they lead. */
function everydayFirst(tree: any[]) {
  return [...tree].sort((a, b) => Number(b.slug === 'home-services') - Number(a.slug === 'home-services'));
}

export function MarketplaceHome() {
  const { user, isClient, isProvider, isAdmin } = useSession();
  const { translateMessage: tr } = useI18n();
  const [categories, setCategories] = useState<{ id: string; name: string }[] | null>(null);
  const [providers, setProviders] = useState<ProviderSearchItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    categoriesApi
      .tree()
      .then((tree) => !cancelled && setCategories(leafCategories(everydayFirst(tree))))
      .catch(() => !cancelled && setCategories([]));
    searchApi
      .providers({ limit: 6 })
      .then((result) => !cancelled && setProviders(result.items))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const firstName = user?.firstName?.trim().split(' ')[0];

  return (
    <main className="bg-canvas text-ink-900">
      <section className="bg-home-forest text-white">
        <div className="page-shell py-9 md:py-16">
          <div className="mx-auto max-w-2xl md:text-center">
            {firstName && <p className="mb-2 text-sm font-semibold text-home-mint">{tr('Hello')}, {firstName}</p>}
            <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-white md:text-5xl">
              {tr('What do you need help with?')}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-white/80">
              {tr('Find trusted people near you for any job. Searching and asking is free.')}
            </p>
            <div className="mt-6 text-left">
              <HeroSearch />
            </div>
            <p className="mt-4 text-sm text-white/80">
              {tr('Prefer providers to contact you?')}{' '}
              <Link href="/requests/new" className="font-bold text-home-mint underline underline-offset-4">
                {tr('Post your job')}
              </Link>
            </p>
          </div>
        </div>
      </section>

      <div className="page-shell space-y-10 py-8 md:space-y-14 md:py-12">
        {isClient && <ActiveJobs />}

        {categories?.length !== 0 && (
          <section aria-labelledby="services-heading">
            <h2 id="services-heading" className="section-title">{tr('Choose a service')}</h2>
            <ul className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:gap-4 lg:grid-cols-5">
              {categories
                ? categories.map((category) => {
                    const Icon = CATEGORY_ICONS.find(([pattern]) => pattern.test(category.name))?.[1] ?? Wrench;
                    return (
                      <li key={category.id}>
                        <Link
                          href={`/search?categoryId=${category.id}`}
                          className="surface-card-interactive flex h-full flex-col items-center justify-center gap-2.5 px-2 py-4 text-center md:py-6"
                        >
                          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                            <Icon className="h-5 w-5" aria-hidden="true" />
                          </span>
                          <span className="text-[13px] font-semibold leading-tight text-ink-900 md:text-sm">
                            {tr(category.name)}
                          </span>
                        </Link>
                      </li>
                    );
                  })
                : Array.from({ length: 9 }, (_, i) => <li key={i} className="skeleton h-[104px] rounded-2xl" />)}
            </ul>
          </section>
        )}

        <section aria-labelledby="providers-heading">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="providers-heading" className="section-title">{tr('Recommended providers')}</h2>
            <Link href="/search" className="text-link shrink-0 text-sm font-semibold">{tr('See all')}</Link>
          </div>
          {failed ? (
            <div className="empty-state mt-4" role="alert">
              <p className="card-title">{tr('We could not load providers')}</p>
              <button type="button" className="btn-primary btn-sm mt-4" onClick={() => setAttempt((n) => n + 1)}>
                {tr('Try again')}
              </button>
            </div>
          ) : providers?.length === 0 ? (
            <div className="empty-state mt-4">
              <p className="card-title">{tr('No providers yet')}</p>
              <p className="mt-1 text-sm text-ink-500">{tr('Post your job and we will tell you when someone can help.')}</p>
              <Link href="/requests/new" className="btn-primary btn-sm mt-4">{tr('Post your job')}</Link>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {providers
                ? providers.map((provider) => <ProviderCard key={provider.id} provider={provider} />)
                : [0, 1, 2].map((i) => <ProviderCardSkeleton key={i} />)}
            </div>
          )}
        </section>

        <section id="how-it-works" aria-labelledby="how-heading" className="scroll-mt-20">
          <h2 id="how-heading" className="section-title">{tr('How it works')}</h2>
          <ol className="mt-4 grid gap-5 md:grid-cols-3 md:gap-8">
            {HOW_IT_WORKS.map((step, index) => (
              <li key={step.title} className="flex gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-700 text-sm font-bold text-white dark:text-home-night">
                  {index + 1}
                </span>
                <div>
                  <h3 className="font-bold text-ink-950">{tr(step.title)}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-600">{tr(step.body)}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {!isProvider && !isAdmin && (
          <section
            id="about"
            className="flex flex-col gap-4 rounded-2xl bg-home-mist p-6 md:flex-row md:items-center md:justify-between md:p-8"
          >
            <div>
              <h2 className="section-title">{tr('Do you offer a service?')}</h2>
              <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-ink-700">
                {tr('Get requests from people near you and send them your price. Free for up to 3 services.')}
              </p>
            </div>
            <Link href="/become-a-provider" className="btn-primary shrink-0">
              {tr('Offer your services')}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </section>
        )}
      </div>
    </main>
  );
}

/** A returning client's first question is "what happened to my job?" */
function ActiveJobs() {
  const { t, translateMessage: tr } = useI18n();
  const [jobs, setJobs] = useState<any[]>([]);

  useEffect(() => {
    let cancelled = false;
    requestsApi
      .mine()
      .then((all) => {
        const live = all.filter(
          (r) =>
            !['CANCELLED', 'EXPIRED'].includes(r.status) && !['COMPLETED', 'CANCELLED'].includes(r.booking?.status),
        );
        // Offers waiting for an answer come first.
        live.sort((a, b) => Number(b.quotes?.length > 0 && !b.booking) - Number(a.quotes?.length > 0 && !a.booking));
        if (!cancelled) setJobs(live.slice(0, 3));
      })
      .catch(() => undefined); // The full list on /requests reports its own errors.
    return () => {
      cancelled = true;
    };
  }, []);

  if (jobs.length === 0) return null;

  return (
    <section aria-labelledby="jobs-heading">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="jobs-heading" className="section-title">{tr('My jobs')}</h2>
        <Link href="/requests" className="text-link shrink-0 text-sm font-semibold">{tr('See all')}</Link>
      </div>
      <ul className="surface-card mt-4 divide-y divide-ink-100">
        {jobs.map((job) => {
          const journey = requestJourney(job, job.quotes ?? []);
          return (
            <li key={job.id}>
              <Link href={`/requests/${job.id}`} className="flex items-center gap-3.5 p-4 transition hover:bg-ink-50">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                  {job.quotes?.length ? (
                    <ClipboardList className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Search className="h-5 w-5" aria-hidden="true" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-ink-950">{formatServiceTitle(job.title)}</span>
                  <span className="block truncate text-sm text-brand-700">{t(journey.headline, journey.headlineValues)}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-ink-400" aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
