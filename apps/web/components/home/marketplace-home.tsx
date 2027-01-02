'use client';

import Link from '@/components/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Building2, ChevronRight, Info, IdCard, MessageSquareQuote } from 'lucide-react';
import { useSession } from '@/components/auth-provider';
import { useI18n, useLocalPath } from '@/components/locale-provider';
import { HomeHero } from '@/components/home/hero';
import { IdeaCard, type IdeaList } from '@/components/idea-photos';
import { TradePicture } from '@/components/trade-picture';
import { PromiseBand } from '@/components/promise';
import { ProviderCard } from '@/components/provider-card';
import { ProviderCardSkeleton } from '@/components/provider-card-skeleton';
import { requestJourney } from '@/components/request-journey';
import { EmptyState, ErrorState } from '@/components/ui/page';
import { categoriesApi, requestsApi, searchApi, type ProviderSearchItem } from '@/lib/api';
import { categoryGroups, type CategoryNode } from '@/lib/categories';
import { formatServiceTitle } from '@/lib/format';
import { SERVICE_GROUPS, servicePath } from '@/lib/service-pages';
import { tradeFor } from '@/lib/trades';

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

/** With fewer photos the row would look empty. The app uses the same number. */
const ENOUGH_IDEAS = 6;

/** A photo for a group of services. */
const roomFor = (group: string) => {
  const room = /home/i.test(group) ? 'home' : /event/i.test(group) ? 'party' : /tech/i.test(group) ? 'tech' : /music|film/i.test(group) ? 'studio' : /business/i.test(group) ? 'office' : null;
  return room && `/images/rooms/${room}.webp`;
};

/** What people look for most leads; the other groups keep their order. */
const placeOf = ({ slug }: CategoryNode) => SERVICE_GROUPS.findIndex((group) => group.slug === slug) + 1 || SERVICE_GROUPS.length + 1;
const everydayFirst = (tree: CategoryNode[]) => [...tree].sort((a, b) => placeOf(a) - placeOf(b));

export function MarketplaceHome({
  categories: initialCategories,
  providers: initialProviders,
  ideas,
}: {
  categories: CategoryNode[] | null;
  providers: ProviderSearchItem[] | null;
  ideas: IdeaList | null;
}) {
  const { user, isClient, isProvider, isAdmin } = useSession();
  const { translateMessage: tr } = useI18n();
  const to = useLocalPath();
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
        .providers({ limit: 8 })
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
      <HomeHero firstName={firstName} providers={providers ?? []} />

      <div className="page-shell space-y-14 py-10 md:space-y-24 md:py-16">
        {isClient && <ActiveJobs />}

        {ideas && ideas.total >= ENOUGH_IDEAS && (
          <section aria-labelledby="ideas-heading">
            <div className="flex items-center justify-between gap-4">
              <h2 id="ideas-heading" className="font-display text-h1 text-ink-950">{tr('Ideas from real work')}</h2>
              <Link href="/ideas" className="text-link shrink-0">{tr('See all')}</Link>
            </div>
            <p className="body-text mt-2">{tr('Photos of finished jobs. Choose one to ask for the same.')}</p>
            <ul className="scroll-x -mx-4 mt-6 flex gap-4 px-4 sm:mx-0 sm:px-0">
              {ideas.items.map((idea) => <IdeaCard key={idea.id} idea={idea} className="w-44 shrink-0 sm:w-56" imageClassName="aspect-[4/5]" />)}
            </ul>
          </section>
        )}

        {categories?.length !== 0 && (
          <section aria-labelledby="services-heading">
            <h2 id="services-heading" className="font-display text-h1 text-ink-950">{tr('Browse by service')}</h2>
            <p className="body-text mt-2">{tr('Choose one to see who does it and what they charge.')}</p>
            <div className="mt-6 space-y-8">
              {categories
                ? groups.map((group) => (
                    <div key={group.group} className="grid gap-5 lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-center lg:gap-10">
                      <div className="relative isolate flex h-32 items-end overflow-hidden rounded-3xl bg-home-night p-5 sm:h-44">
                        {roomFor(group.group) ? (
                          <>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={roomFor(group.group)!} alt="" width={1200} height={640} loading="lazy" className="absolute inset-0 -z-10 h-full w-full object-cover object-right" />
                            <div className="photo-shade absolute inset-0 -z-10" aria-hidden="true" />
                          </>
                        ) : (
                          // No photo of this group yet: the picture of its first service.
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={tradeFor(group.options[0].name)} alt="" width={420} height={420} loading="lazy" className="absolute inset-y-0 right-3 -z-10 h-full w-auto object-contain py-2" />
                        )}
                        <h3 className="max-w-[60%] font-display text-h2 !text-white">{tr(group.group)}</h3>
                      </div>
                      <ul className="scroll-x -mx-4 flex gap-4 px-4 sm:mx-0 sm:flex-wrap sm:gap-6 sm:px-0 lg:grid lg:grid-cols-6 lg:gap-3">
                        {group.options.map((category) => (
                          <li key={category.id} className="w-24 shrink-0 sm:w-32 lg:w-auto">
                            <Link href={to(servicePath(category.slug) ?? '') || `/search?categoryId=${category.id}`} className="group flex flex-col items-center gap-2.5 rounded-2xl text-center">
                              <TradePicture words={[category.name]} className="aspect-square w-full max-w-28 rounded-full transition-colors group-hover:bg-ink-200" />
                              <span className="text-xs font-semibold text-ink-950 sm:text-md">{tr(category.name)}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))
                : Array.from({ length: 2 }, (_, i) => <div key={i} className="skeleton h-44 !rounded-3xl" />)}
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
            <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {providers
                ? providers.slice(0, 4).map((provider) => <ProviderCard key={provider.id} provider={provider} shape="tall" />)
                : [0, 1, 2, 3].map((i) => <ProviderCardSkeleton key={i} tall />)}
            </div>
          )}
        </section>

        <section id="how-it-works" aria-labelledby="how-heading" className="scroll-mt-20">
          <h2 id="how-heading" className="font-display text-h1 text-ink-950">{tr('How it works')}</h2>
          <ol className="mt-6 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
            {STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-4 rounded-3xl bg-ink-100 p-5 sm:flex-col sm:gap-8 sm:p-6">
                <span className="tabular flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-700 font-display text-lg font-bold text-white dark:text-home-night" aria-hidden="true">
                  {index + 1}
                </span>
                <div>
                  <h3 className="card-title">{tr(step.title)}</h3>
                  <p className="body-text mt-1.5">{tr(step.body)}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <PromiseBand />

        <section id="verification" aria-labelledby="verification-heading" className="scroll-mt-20 lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-14">
          <h2 id="verification-heading" className="font-display text-h1 text-ink-950 max-w-xl">{tr('What we check, and what we do not')}</h2>
          <dl className="mt-6 grid gap-x-10 gap-y-7 sm:grid-cols-2 lg:mt-0">
            {CHECKS.map(({ icon: Icon, title, body }) => (
              <div key={title} className="flex gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-ink-200" aria-hidden="true">
                  <Icon className="h-5 w-5 text-ink-950" />
                </span>
                <div>
                  <dt className="card-title">{tr(title)}</dt>
                  <dd className="body-text mt-1 max-w-md">{tr(body)}</dd>
                </div>
              </div>
            ))}
          </dl>
        </section>

        {!isProvider && !isAdmin && (
          <section id="about" aria-labelledby="provider-heading" className="relative isolate overflow-hidden rounded-3xl bg-home-night px-6 py-10 sm:px-12 sm:py-20">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/rooms/work.webp" alt="" width={1200} height={640} loading="lazy" className="absolute inset-0 -z-10 h-full w-full object-cover object-right" />
            <div className="photo-shade absolute inset-0 -z-10" aria-hidden="true" />
            <div className="max-w-md">
              <h2 id="provider-heading" className="font-display text-h1 !text-white">{tr('Good at what you do? Get requests near you.')}</h2>
              <p className="mt-3 text-md text-white/90">{tr('Show your work, set your own prices and answer the jobs you want. Free for up to 3 services.')}</p>
              <Link href="/become-a-provider" className="btn-on-dark btn-lg mt-6">
                {tr('Offer your services')}
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Link>
            </div>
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
