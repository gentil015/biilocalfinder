'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Building2, ChevronRight, Info, IdCard, MessageSquareQuote } from 'lucide-react';
import { useSession } from '@/components/auth-provider';
import { useI18n } from '@/components/locale-provider';
import { HeroSearch } from '@/components/home/hero-search';
import { ProviderCard } from '@/components/provider-card';
import { ProviderCardSkeleton } from '@/components/provider-card-skeleton';
import { requestJourney } from '@/components/request-journey';
import { EmptyState, ErrorState } from '@/components/ui/page';
import { categoriesApi, requestsApi, searchApi, type ProviderSearchItem } from '@/lib/api';
import { categoryGroups, type CategoryNode } from '@/lib/categories';
import { formatServiceTitle } from '@/lib/format';

const STEPS = [
  { title: 'Say what you need', body: 'Search for a provider, or post the job and let providers write to you.' },
  { title: 'Compare prices and reviews', body: 'Providers send you their price. Ask them questions in the chat before you decide.' },
  { title: 'Agree and get it done', body: 'Accept one offer and fix the day. You pay the provider directly, not on this site.' },
  { title: 'Leave a review', body: 'Say how it went. It helps the next person choose.' },
];

const CHECKS = [
  { icon: IdCard, title: 'Who they are', body: 'A verified provider sent us an ID card, passport or driving licence, and our team checked it.' },
  { icon: Building2, title: 'Their business', body: 'The business mark means we also checked a registration or tax document. This one is optional.' },
  { icon: MessageSquareQuote, title: 'Their reviews', body: 'Only a client who finished a job with the provider can write a review.' },
  { icon: Info, title: 'What a badge does not mean', body: 'We do not test how well someone works. Read the reviews and agree the price before work starts.' },
];

/** Home repairs are looked for far more often than events, so they lead. */
const everydayFirst = (tree: CategoryNode[]) =>
  [...tree].sort((a: any, b: any) => Number(b.slug === 'home-services') - Number(a.slug === 'home-services'));

export function MarketplaceHome({
  categories: initialCategories,
  providers: initialProviders,
}: {
  categories: CategoryNode[] | null;
  providers: ProviderSearchItem[] | null;
}) {
  const { user, isClient, isProvider, isAdmin } = useSession();
  const { translateMessage: tr } = useI18n();
  const [categories, setCategories] = useState(initialCategories);
  const [providers, setProviders] = useState(initialProviders);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // Only when the server could not get them.
  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    if (!initialCategories) {
      categoriesApi
        .tree()
        .then((tree) => !cancelled && setCategories(tree))
        .catch(() => !cancelled && setCategories([]));
    }
    if (!initialProviders) {
      searchApi
        .providers({ limit: 4 })
        .then((result) => !cancelled && setProviders(result.items))
        .catch(() => !cancelled && setFailed(true));
    }
    return () => {
      cancelled = true;
    };
  }, [attempt, initialCategories, initialProviders]);

  const groups = categoryGroups(everydayFirst(categories ?? []));
  const firstName = user?.firstName?.trim().split(' ')[0];

  return (
    <main>
      <section className="relative overflow-hidden bg-home-night text-white">
        <div className="imigongo absolute inset-y-0 right-0 hidden w-[36rem] text-white/[0.09] lg:block" aria-hidden="true" />
        <div className="page-shell relative pb-12 pt-10 md:pb-20 md:pt-20">
          <div className="max-w-3xl">
            {firstName && (
              <p className="mb-3 text-md text-white/80">
                {tr('Hello')}, {firstName}
              </p>
            )}
            <h1 className="font-display text-display text-white">{tr('Find someone good for the job')}</h1>
            <p className="mt-4 max-w-xl text-lg text-white/80">
              {tr('Plumbers, cleaners, photographers and more across Rwanda. See their prices and reviews, then ask. It is free for clients.')}
            </p>
          </div>
          <div className="mt-7 max-w-4xl md:mt-10">
            <HeroSearch />
          </div>
          <p className="mt-4 flex flex-wrap items-center gap-x-2 text-md text-white/80">
            {tr('Not sure who to ask?')}
            <Link href="/requests/new" className="inline-flex min-h-11 items-center font-semibold text-sun underline underline-offset-4">
              {tr('Post your job and let providers write to you')}
            </Link>
          </p>
        </div>
        <div className="imigongo-band text-sun" aria-hidden="true" />
      </section>

      <div className="page-shell space-y-14 py-10 md:space-y-24 md:py-20">
        {isClient && <ActiveJobs />}

        {categories?.length !== 0 && (
          <section aria-labelledby="services-heading" className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-12">
            <div>
              <h2 id="services-heading" className="font-display text-h1 text-ink-950">{tr('Browse by service')}</h2>
              <p className="body-text mt-2">{tr('Choose one to see who does it and what they charge.')}</p>
            </div>
            <div className="grid gap-x-12 gap-y-8 lg:grid-cols-2">
              {categories
                ? groups.map((group) => (
                    <div key={group.group}>
                      {groups.length > 1 && <h3 className="text-sm font-semibold text-ink-600">{tr(group.group)}</h3>}
                      <ul className="mt-1 grid grid-cols-2 gap-x-6 md:grid-cols-3 lg:grid-cols-1">
                        {group.options.map((category) => (
                          <li key={category.id} className="border-b border-ink-200">
                            <Link
                              href={`/search?categoryId=${category.id}`}
                              className="group flex min-h-14 items-center justify-between gap-2 font-display text-md font-semibold text-ink-950 sm:text-lg hover:text-brand-700"
                            >
                              {tr(category.name)}
                              <ChevronRight className="h-4 w-4 shrink-0 text-ink-400 group-hover:text-brand-700" aria-hidden="true" />
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))
                : Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton h-10" />)}
            </div>
          </section>
        )}

        <section aria-labelledby="providers-heading">
          <div className="flex items-center justify-between gap-4">
            <h2 id="providers-heading" className="font-display text-h1 text-ink-950">{tr('Providers to start with')}</h2>
            <Link href="/search" className="text-link shrink-0">{tr('See all')}</Link>
          </div>
          {failed ? (
            <ErrorState className="mt-4" title={tr('We could not load the providers')} onRetry={() => setAttempt((n) => n + 1)} />
          ) : providers?.length === 0 ? (
            <EmptyState
              className="mt-4"
              title={tr('No providers yet')}
              body={tr('Post your job and we will tell you when someone can help.')}
              action={<Link href="/requests/new" className="btn-primary">{tr('Post your job')}</Link>}
            />
          ) : (
            <div className="mt-5 grid gap-4 lg:grid-cols-2">
              {providers
                ? providers.map((provider) => <ProviderCard key={provider.id} provider={provider} />)
                : [0, 1, 2, 3].map((i) => <ProviderCardSkeleton key={i} />)}
            </div>
          )}
        </section>

        <section id="how-it-works" aria-labelledby="how-heading" className="scroll-mt-20 lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-12">
          <h2 id="how-heading" className="font-display text-h1 text-ink-950">{tr('How it works')}</h2>
          <ol className="mt-6 lg:mt-1">
            {STEPS.map((step, index) => (
              <li key={step.title} className="relative flex gap-5 pb-8 last:pb-0">
                {index < STEPS.length - 1 && <span className="absolute bottom-0 left-[17px] top-9 w-px bg-ink-300" aria-hidden="true" />}
                <span className="tabular flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-ink-300 bg-surface font-display font-semibold text-ink-950" aria-hidden="true">
                  {index + 1}
                </span>
                <div className="max-w-xl pt-1">
                  <h3 className="card-title">{tr(step.title)}</h3>
                  <p className="body-text mt-1">{tr(step.body)}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <section id="verification" aria-labelledby="verification-heading" className="scroll-mt-16 border-y border-ink-200 bg-surface">
        <div className="page-shell py-12 md:py-20">
          <h2 id="verification-heading" className="font-display text-h1 text-ink-950 max-w-xl">{tr('What we check, and what we do not')}</h2>
          <dl className="mt-7 grid gap-x-12 gap-y-7 md:grid-cols-2">
            {CHECKS.map(({ icon: Icon, title, body }) => (
              <div key={title} className="border-t border-ink-950 pt-4">
                <dt className="card-title flex items-center gap-2.5">
                  <Icon className="h-5 w-5 text-brand-700" aria-hidden="true" />
                  {tr(title)}
                </dt>
                <dd className="body-text mt-2 max-w-md">{tr(body)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {!isProvider && !isAdmin && (
        <section id="about" aria-labelledby="provider-heading" className="page-shell flex flex-col gap-6 py-12 md:flex-row md:items-end md:justify-between md:py-20">
          <div className="max-w-2xl">
            <h2 id="provider-heading" className="font-display text-h1 text-ink-950">{tr('Good at what you do? Get requests near you.')}</h2>
            <p className="body-text mt-3">{tr('Show your work, set your own prices and answer the jobs you want. Free for up to 3 services.')}</p>
          </div>
          <Link href="/become-a-provider" className="btn-primary btn-lg shrink-0">
            {tr('Offer your services')}
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Link>
        </section>
      )}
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
          (r) => !['CANCELLED', 'EXPIRED'].includes(r.status) && !['COMPLETED', 'CANCELLED'].includes(r.booking?.status),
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
      <div className="flex items-center justify-between gap-4">
        <h2 id="jobs-heading" className="font-display text-h1 text-ink-950">{tr('My jobs')}</h2>
        <Link href="/requests" className="text-link shrink-0">{tr('See all')}</Link>
      </div>
      <ul className="surface-card mt-4 divide-y divide-ink-200">
        {jobs.map((job) => {
          const journey = requestJourney(job, job.quotes ?? []);
          return (
            <li key={job.id}>
              <Link href={`/requests/${job.id}`} className="flex min-h-[72px] items-center gap-4 px-4 py-3 hover:bg-ink-50 sm:px-5">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink-950">{formatServiceTitle(job.title)}</span>
                  <span className="block text-sm text-ink-600">{t(journey.headline, journey.headlineValues)}</span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-ink-400" aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
