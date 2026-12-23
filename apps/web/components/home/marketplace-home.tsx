'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Bell,
  Check,
  ChevronRight,
  LocateFixed,
  MapPin,
  MessageCircle,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { HeroSearch } from '@/components/home/hero-search';
import { MarketplaceProfessionalCard } from '@/components/marketplace/marketplace-professional-card';
import { MarketplaceServiceCard } from '@/components/marketplace/marketplace-service-card';
import { ProviderAvatar } from '@/components/marketplace/provider-avatar';
import { offeringsApi, searchApi, type ProviderSearchItem } from '@/lib/api';
import { formatBusinessName } from '@/lib/format';
import {
  MARKETPLACE_CATEGORIES,
  MARKETPLACE_CATEGORY_IMAGES,
  MARKETPLACE_HERO_IMAGE,
  offeringForProvider,
  offeringTitle,
  providerLocationLabel,
} from '@/lib/marketplace';

type LoadState = 'loading' | 'ready' | 'error';

export function MarketplaceHome() {
  const { user } = useAuth();
  const [providers, setProviders] = useState<ProviderSearchItem[] | null>(null);
  const [offerings, setOfferings] = useState<any[] | null>(null);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [nearby, setNearby] = useState<ProviderSearchItem[] | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const load = useCallback(() => {
    let active = true;
    setLoadState('loading');

    Promise.allSettled([
      searchApi.providers({ sort: 'highest_rated', limit: 12 }),
      offeringsApi.listPublic({ limit: 40 }),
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
  }, []);

  useEffect(() => load(), [load]);

  const firstName = user?.firstName?.trim().split(' ')[0] ?? 'there';

  function findNearby() {
    if (!navigator.geolocation) {
      setLocationError('Location is not supported by this browser.');
      return;
    }
    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const result = await searchApi.providers({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            radiusKm: 25,
            sort: 'nearest',
            limit: 6,
          });
          setNearby(result.items);
        } catch {
          setLocationError('We could not load providers near you. Try again.');
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocationError('Location access was declined. You can still search by city.');
        setLocating(false);
      },
      { timeout: 8000 },
    );
  }

  return (
    <main className="overflow-hidden bg-canvas pb-6 text-ink-900">
      <MobileHero
        user={user}
        firstName={firstName}
        locating={locating}
        locationError={locationError}
        onLocate={findNearby}
      />

      <section className="relative hidden overflow-hidden bg-home-night md:block">
        <div className="absolute inset-0">
          <Image src={MARKETPLACE_HERO_IMAGE} alt="" fill priority sizes="100vw" className="object-cover object-center opacity-45" />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-brand-700/92 via-brand-600/78 to-brand-700/30" />
        <div className="page-shell relative py-14 lg:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-brand-50">
                <span className="h-1.5 w-1.5 rounded-full bg-rating-400" />
                Your trusted local services marketplace
              </p>
              <h2 className="mt-5 max-w-2xl font-display text-[clamp(2.25rem,4vw,3.5rem)] font-extrabold leading-[1.05] tracking-[-0.035em] text-white">
                Find the right professional for every job.
              </h2>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-white/70">
                Discover trusted local experts, compare real profiles and get your work done with confidence.
              </p>
              <div className="mt-7 max-w-2xl">
                <HeroSearch />
                <Link
                  href="/find"
                  className="mt-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-bold text-white transition hover:bg-white/20"
                >
                  <Sparkles className="h-4 w-4 text-rating-400" aria-hidden="true" />
                  Not sure where to start? Try Find for me
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="hidden lg:block">
              <div className="relative ml-auto w-full max-w-md rounded-[32px] border border-white/10 bg-white/5 p-3 backdrop-blur-md">
                <div className="relative aspect-[4/3] overflow-hidden rounded-[24px]">
                  <Image
                    src={MARKETPLACE_CATEGORY_IMAGES.cleaning}
                    alt="Professional service provider at work"
                    fill
                    sizes="(max-width: 1024px) 0px, 420px"
                    className="object-cover"
                  />
                  <div className="absolute inset-x-4 bottom-4 rounded-2xl bg-surface/95 p-4 shadow-xl backdrop-blur">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                        <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-ink-950">Verified local professionals</p>
                        <p className="text-xs text-ink-500">Identity checks and real booking reviews.</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="page-shell py-8 md:py-16" aria-labelledby="explore-categories">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-brand-200/80 bg-brand-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.14em] text-brand-700">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-600" aria-hidden="true" />
              Browse by service
            </p>
            <h2
              id="explore-categories"
              className="mt-3 font-display text-[clamp(1.5rem,2.4vw,2.125rem)] font-extrabold leading-tight tracking-[-0.03em] text-ink-950"
            >
              Explore Categories
            </h2>
            <p className="mt-1.5 text-sm text-ink-500">Pick a service to see trusted professionals near you.</p>
          </div>
          <Link
            href="/search"
            className="group inline-flex shrink-0 items-center gap-2 self-start rounded-full border border-ink-200 bg-surface px-4 py-2.5 text-sm font-bold text-ink-800 shadow-xs transition hover:border-brand-300 hover:text-brand-700 sm:self-auto"
          >
            View all services
            <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-6 flex snap-x gap-3.5 overflow-x-auto pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:mt-8 md:grid md:grid-cols-3 md:gap-5 md:overflow-visible lg:grid-cols-5">
          {MARKETPLACE_CATEGORIES.map((category, index) => {
            const active = selectedCategory === category.slug;
            return (
              <Link
                key={category.slug}
                href={`/categories/${category.slug}`}
                onClick={() => setSelectedCategory(category.slug)}
                aria-current={active ? 'page' : undefined}
                className={`group flex w-[168px] shrink-0 snap-start flex-col overflow-hidden rounded-[24px] border bg-surface shadow-xs transition duration-200 ease-out hover:-translate-y-1 hover:border-brand-300 hover:shadow-card md:w-auto ${
                  active ? 'border-brand-700 ring-2 ring-brand-500/15' : 'border-ink-200/80'
                }`}
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-home-mist">
                  <Image
                    src={category.image}
                    alt=""
                    fill
                    sizes="(max-width: 768px) 168px, (max-width: 1024px) 30vw, 220px"
                    className="object-cover transition duration-500 ease-out group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-home-night/30 via-transparent to-transparent" />
                  <span className="absolute left-3 top-3 inline-flex h-6 items-center rounded-full border border-white/25 bg-home-night/40 px-2 text-[10px] font-bold tabular-nums text-white backdrop-blur-sm">
                    0{index + 1}
                  </span>
                </div>
                <div className="flex flex-1 items-end justify-between gap-2 p-4">
                  <div className="min-w-0">
                    <p className="truncate font-display text-base font-extrabold tracking-tight text-ink-950">
                      {category.name}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-ink-500">{category.hint}</p>
                  </div>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700 transition duration-200 group-hover:bg-brand-700 group-hover:text-white">
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="page-shell py-3 md:py-12" aria-labelledby="promo-heading">
        <div className="bg-hero-premium relative overflow-hidden rounded-[32px] text-white shadow-lg">
          <div className="absolute inset-y-0 right-0 hidden w-1/2 md:block">
            <Image src={MARKETPLACE_HERO_IMAGE} alt="" fill sizes="50vw" className="object-cover opacity-90" />
            <div className="absolute inset-0 bg-gradient-to-r from-brand-700 via-brand-700/72 to-transparent" />
          </div>
          <div className="relative grid gap-6 p-6 sm:p-8 md:grid-cols-2 md:items-center md:p-12">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/70">BII LocalFinder</p>
              <h2 id="promo-heading" className="mt-3 max-w-lg font-display text-[26px] font-extrabold leading-[1.1] tracking-[-0.03em] sm:text-4xl">
                Find the right professional for every job.
              </h2>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/75 sm:text-base">
                Discover trusted local experts and get your work done with confidence.
              </p>
              <Link href="/search" className="btn-accent mt-6 rounded-2xl px-5">
                Explore Services <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="relative h-36 overflow-hidden rounded-[24px] md:hidden">
              <Image src={MARKETPLACE_CATEGORY_IMAGES.cleaning} alt="Professional at work" fill sizes="100vw" className="object-cover" />
            </div>
            <div className="hidden md:block" />
          </div>
        </div>
      </section>

      <RailSection
        id="popular-services"
        title="Popular Services"
        subtitle="Real profiles, ratings and starting prices from the marketplace."
        href="/search"
        state={loadState}
        count={providers?.length ?? 0}
        onRetry={load}
        emptyTitle="Providers are joining the marketplace"
        emptyBody="No public profiles are available yet. Post a request or join as a provider to be discovered."
        skeleton={<ServiceRailSkeleton />}
      >
        {providers && providers.length > 0 && (
          <div className="mt-4 flex gap-4 overflow-x-auto pb-3 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:grid md:grid-cols-2 md:overflow-visible lg:grid-cols-3 xl:grid-cols-4">
            {providers.slice(0, 8).map((provider) => (
              <MarketplaceServiceCard key={provider.id} provider={provider} offerings={offerings} />
            ))}
          </div>
        )}
      </RailSection>

      <RailSection
        id="top-professionals"
        title="Top Professionals"
        subtitle="Verified professionals have passed identity checks — open a profile to see their work and reviews."
        href="/search?sort=highest_rated"
        state={loadState}
        count={providers?.length ?? 0}
        onRetry={load}
        emptyTitle="No professionals yet"
        emptyBody="Top professionals will appear here as providers publish their services."
        skeleton={<ProfessionalRailSkeleton />}
      >
        {providers && providers.length > 0 && (
          <div className="mt-4 flex gap-4 overflow-x-auto pb-3 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:grid md:grid-cols-2 md:overflow-visible lg:grid-cols-3">
            {providers.slice(0, 6).map((provider) => (
              <MarketplaceProfessionalCard
                key={provider.id}
                provider={provider}
                offerings={offerings}
                actionLabel="View Profile"
              />
            ))}
          </div>
        )}
      </RailSection>

      <section className="page-shell py-5 md:py-14" aria-labelledby="nearby-heading">
        <SectionHeading
          id="nearby-heading"
          title="Professionals Near You"
          href="/search"
          actionLabel="See All"
          subtitle="Use your location to see who can reach you."
        />

        <div className="mt-4">
          {nearby === null && (
            <div className="flex flex-col items-start gap-4 rounded-[28px] border border-dashed border-brand-200 bg-brand-50/60 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface text-brand-700 shadow-xs">
                  <LocateFixed className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-display text-base font-extrabold text-ink-950">See who is close to you</p>
                  <p className="mt-1 text-sm text-ink-600">Share your location to find providers within 25 km.</p>
                </div>
              </div>
              <button type="button" onClick={findNearby} disabled={locating} className="btn-primary shrink-0 rounded-2xl">
                {locating ? 'Locating…' : 'Use my location'}
              </button>
            </div>
          )}

          {locationError && <p className="error-text mt-3" role="alert">{locationError}</p>}

          {nearby && nearby.length === 0 && !locationError && (
            <div className="empty-state">
              <MapPin className="h-5 w-5 text-brand-700" aria-hidden="true" />
              <p className="mt-3 font-bold text-ink-950">No nearby providers found</p>
              <p className="mt-1 text-sm text-ink-500">Try a wider search or browse all professionals.</p>
              <Link href="/search" className="btn-primary btn-sm mt-4">Browse all</Link>
            </div>
          )}

          {nearby && nearby.length > 0 && (
            <div className="flex gap-3 overflow-x-auto pb-3 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:grid md:grid-cols-2 lg:grid-cols-3 md:overflow-visible">
              {nearby.map((provider) => {
                const offering = offeringForProvider(offerings, provider.id);
                return (
                  <Link
                    key={provider.id}
                    href={`/providers/${provider.id}`}
                    className="flex w-[270px] shrink-0 items-center gap-3 rounded-[24px] border border-ink-200/80 bg-surface p-4 shadow-xs transition hover:border-brand-200 hover:shadow-card md:w-auto"
                  >
                    <ProviderAvatar provider={provider} className="h-12 w-12" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-ink-950">{formatBusinessName(provider.businessName)}</p>
                      <p className="truncate text-xs text-brand-700">
                        {offeringTitle(offering, 'Local service provider')}
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-ink-500">
                        <span className="inline-flex items-center gap-1 font-bold text-ink-800">
                          <Star className="h-3.5 w-3.5 fill-rating-400 text-rating-400" aria-hidden="true" />
                          {provider.reviewCount > 0 ? provider.rating.toFixed(1) : 'New'}
                        </span>
                        <span>{providerLocationLabel(provider)}</span>
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-ink-400" aria-hidden="true" />
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-24 bg-home-mist py-8 md:py-16">
        <div className="page-shell">
          <SectionHeading
            id="how-title"
            title="How BII LocalFinder Works"
            subtitle="Three simple steps from search to a confirmed booking."
          />
          <ol className="mt-5 grid gap-4 md:mt-8 md:grid-cols-3">
            {[
              { icon: Search, title: 'Discover', body: 'Find the service you need from trusted local categories.' },
              { icon: BadgeCheck, title: 'Compare', body: 'Explore real profiles, ratings, prices and availability.' },
              { icon: MessageCircle, title: 'Connect', body: 'Contact or book the right professional in a few taps.' },
            ].map((step, index) => {
              const Icon = step.icon;
              return (
                <li key={step.title} className="rounded-[28px] border border-ink-200/70 bg-surface p-5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="font-display text-2xl font-extrabold text-home-mist">0{index + 1}</span>
                  </div>
                  <h3 className="mt-4 font-display text-lg font-extrabold tracking-tight text-ink-950">{step.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-600">{step.body}</p>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <section id="about" className="page-shell scroll-mt-24 py-8 md:py-16">
        <div className="relative overflow-hidden rounded-[32px] border border-ink-200/80 bg-surface">
          <div className="grid md:grid-cols-2">
            <div className="relative min-h-[230px] md:min-h-full">
              <Image
                src={MARKETPLACE_CATEGORY_IMAGES.events}
                alt="Professional service provider working"
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-home-night/40 to-transparent md:bg-gradient-to-r" />
            </div>
            <div className="p-6 sm:p-9">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">For service providers</p>
              <h2 className="mt-3 font-display text-[26px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink-950 sm:text-4xl">
                Grow Your Business with BII LocalFinder
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-600">
                Connect with customers, showcase your services and grow your professional presence.
              </p>
              <ul className="mt-5 space-y-2.5">
                {['A profile that shows your work', 'Structured requests and quotes', 'Reviews tied to completed bookings'].map((item) => (
                  <li key={item} className="flex items-center gap-2 text-sm font-medium text-ink-700">
                    <Check className="h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
              <Link href="/register?role=provider" className="btn-primary mt-6 rounded-2xl px-5">
                Join as a Provider <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

/**
 * Small-screen hero: a focused, app-like command centre. The cover art and
 * forest wash stay, but the content is now a tidy vertical stack — brand bar,
 * greeting, one elevated search card, two quick actions, a location control
 * and a pinned trust strip — so every control lines up cleanly on phones and
 * small tablets. Desktop keeps its own split hero below.
 */
function MobileHero({
  user,
  firstName,
  locating,
  locationError,
  onLocate,
}: {
  user: { avatarUrl?: string | null; firstName?: string; email?: string } | null;
  firstName: string;
  locating: boolean;
  locationError: string | null;
  onLocate: () => void;
}) {
  const initial = (user?.firstName?.charAt(0) || user?.email?.charAt(0) || 'G').toUpperCase();

  return (
    <section
      className="relative isolate flex min-h-[min(680px,92svh)] flex-col overflow-hidden rounded-b-[36px] bg-home-night text-white md:hidden"
      aria-labelledby="mobile-hero-title"
    >
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        <Image
          src={MARKETPLACE_HERO_IMAGE}
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-[54%_center]"
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(6,36,27,0.88)_0%,rgba(4,38,29,0.82)_42%,rgba(8,24,18,0.96)_100%)]" />
        <div className="animate-float absolute -right-24 -top-28 h-72 w-72 rounded-full bg-home-mint/20 blur-[80px]" />
        <div className="absolute -left-28 bottom-16 h-64 w-64 rounded-full bg-brand-500/20 blur-[90px]" />
        <div className="hero-grid absolute inset-0 opacity-70" />
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-b from-transparent to-home-night/80" />
      </div>

      <div className="relative flex flex-1 flex-col px-5 pb-7 pt-5 sm:px-6 sm:pb-8">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-[13px] border border-white/15 bg-white/10 backdrop-blur">
              <span className="font-display text-[13px] font-black tracking-[-0.04em] text-home-mint">BII</span>
            </span>
            <div className="leading-tight">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-white">Localfinder</p>
              <p className="mt-0.5 text-[10px] font-medium text-white/60">Trusted help, close to home</p>
            </div>
          </div>

          <div className="flex items-center gap-0.5 rounded-full border border-white/10 bg-white/5 p-1 backdrop-blur">
            <Link
              href="/assistant"
              aria-label="Open AI Assistant"
              className="flex h-8 w-8 items-center justify-center rounded-full text-white/75 transition hover:bg-white/10 hover:text-white"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href={user ? '/notifications' : '/login'}
              aria-label={user ? 'Notifications' : 'Sign in to see notifications'}
              className="flex h-8 w-8 items-center justify-center rounded-full text-white/75 transition hover:bg-white/10 hover:text-white"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href={user ? '/account' : '/login'}
              aria-label={user ? 'Your profile' : 'Sign in'}
              className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border border-white/20 bg-white/10 text-[10px] font-extrabold text-white"
            >
              {user?.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                initial
              )}
            </Link>
          </div>
        </div>

        <div className="mt-8 sm:mt-10">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-white/80 backdrop-blur">
            <span
              className="h-1.5 w-1.5 rounded-full bg-home-mint shadow-[0_0_0_4px_rgba(134,220,172,0.16)]"
              aria-hidden="true"
            />
            Local services, simplified
          </p>

          <h1
            id="mobile-hero-title"
            className="mt-4 font-display text-[clamp(1.9rem,8.5vw,2.65rem)] font-extrabold leading-[1.05] tracking-[-0.04em] text-white"
          >
            {user ? (
              <>
                Welcome back,
                <span className="block text-home-mint">{firstName}</span>
              </>
            ) : (
              <>
                Welcome to
                <span className="block text-home-mint">BII LocalFinder</span>
              </>
            )}
          </h1>
          <p className="mt-3 max-w-[21rem] text-[13px] leading-relaxed text-white/75 sm:text-sm">
            Compare verified local pros, check real reviews and book the right help with confidence.
          </p>
        </div>

        <div className="mt-6 rounded-[28px] border border-white/20 bg-canvas/95 p-3 shadow-[0_30px_70px_-35px_rgba(0,0,0,0.85)] backdrop-blur-xl">
          <div className="flex items-center justify-between gap-3 px-1 pb-2 pt-0.5">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-500">
              Search local services
            </p>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-[10px] font-bold text-brand-700">
              <MapPin className="h-3 w-3" aria-hidden="true" />
              Near you
            </span>
          </div>
          <HeroSearch compact />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <Link
            href="/find"
            aria-label="Try Find for me"
            className="group flex items-center gap-2 rounded-2xl border border-home-mint/25 bg-home-mint/10 p-2.5 backdrop-blur transition hover:bg-home-mint/20 active:scale-[0.98]"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-home-mint text-home-night shadow-[0_10px_24px_-12px_rgba(134,220,172,0.9)]">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-bold leading-tight text-white">Find for me</span>
              <span className="block truncate text-[10px] leading-tight text-white/60">AI picks the best pro</span>
            </span>
            <ArrowRight
              className="h-3.5 w-3.5 shrink-0 text-home-mint transition group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
          <Link
            href="/requests/new"
            className="group flex items-center gap-2 rounded-2xl border border-white/[0.12] bg-white/[0.07] p-2.5 backdrop-blur transition hover:bg-white/15 active:scale-[0.98]"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white">
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-bold leading-tight text-white">Post a request</span>
              <span className="block truncate text-[10px] leading-tight text-white/60">Let pros come to you</span>
            </span>
            <ArrowRight
              className="h-3.5 w-3.5 shrink-0 text-white/60 transition group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>

        <button
          type="button"
          onClick={onLocate}
          disabled={locating}
          className="mt-2.5 flex w-full items-center gap-3 rounded-2xl bg-surface/95 p-3 text-left text-ink-900 shadow-lg backdrop-blur transition active:scale-[0.99] disabled:opacity-80"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <LocateFixed className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink-400">
              Your location
            </span>
            <span className="block truncate text-[13px] font-bold text-ink-900">
              {locating ? 'Finding your location…' : 'Use my current location'}
            </span>
          </span>
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-canvas text-brand-700">
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </button>

        {locationError && (
          <p className="mt-2 text-xs font-semibold text-rating-400" role="alert">
            {locationError}
          </p>
        )}

        <div className="mt-auto pt-6">
          <div className="grid grid-cols-3 divide-x divide-white/10 rounded-2xl border border-white/10 bg-home-night/40 p-3 backdrop-blur">
            <div className="flex flex-col items-center gap-1 px-1 text-center">
              <BadgeCheck className="h-4 w-4 text-home-mint" aria-hidden="true" />
              <span className="text-[10px] font-semibold leading-tight text-white/75">Verified pros</span>
            </div>
            <div className="flex flex-col items-center gap-1 px-1 text-center">
              <ShieldCheck className="h-4 w-4 text-home-mint" aria-hidden="true" />
              <span className="text-[10px] font-semibold leading-tight text-white/75">Secure payment</span>
            </div>
            <div className="flex flex-col items-center gap-1 px-1 text-center">
              <Users className="h-4 w-4 text-home-mint" aria-hidden="true" />
              <span className="text-[10px] font-semibold leading-tight text-white/75">Local experts</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function SectionHeading({
  id,
  title,
  subtitle,
  href = '/search',
  actionLabel = 'View All',
}: {
  id?: string;
  title: string;
  subtitle?: string;
  href?: string;
  actionLabel?: string;
}) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div className="min-w-0">
        <h2 id={id} className="font-display text-[21px] font-extrabold tracking-[-0.03em] text-ink-950 sm:text-2xl">
          {title}
        </h2>
        {subtitle && <p className="mt-1 text-xs text-ink-500 sm:text-sm">{subtitle}</p>}
      </div>
      <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-brand-700 underline-offset-4 hover:underline sm:text-sm">
        {actionLabel} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </Link>
    </div>
  );
}

function RailSection({
  id,
  title,
  subtitle,
  href,
  state,
  count,
  onRetry,
  emptyTitle,
  emptyBody,
  skeleton,
  children,
}: {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  state: LoadState;
  count: number;
  onRetry: () => void;
  emptyTitle: string;
  emptyBody: string;
  skeleton: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="page-shell py-5 md:py-12" aria-labelledby={id}>
      <SectionHeading id={id} title={title} subtitle={subtitle} href={href} />
      {state === 'loading' && skeleton}
      {state === 'error' && (
        <div className="empty-state mt-4" role="alert">
          <Sparkles className="h-5 w-5 text-brand-700" aria-hidden="true" />
          <p className="mt-3 font-bold text-ink-950">We could not load marketplace data</p>
          <p className="mt-1 text-sm text-ink-500">Please check your connection and try again.</p>
          <button type="button" onClick={onRetry} className="btn-primary btn-sm mt-4">Try again</button>
        </div>
      )}
      {state === 'ready' && count === 0 && (
        <div className="empty-state mt-4">
          <Users className="h-5 w-5 text-brand-700" aria-hidden="true" />
          <p className="mt-3 font-bold text-ink-950">{emptyTitle}</p>
          <p className="mt-1 text-sm text-ink-500">{emptyBody}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Link href="/requests/new" className="btn-primary btn-sm">Post a request</Link>
            <Link href="/register?role=provider" className="btn-secondary btn-sm">Become a provider</Link>
          </div>
        </div>
      )}
      {state === 'ready' && count > 0 && children}
    </section>
  );
}

function ServiceRailSkeleton() {
  return (
    <div className="mt-4 flex gap-4 overflow-hidden md:grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {[0, 1, 2, 3].map((item) => (
        <div key={item} className="w-[260px] shrink-0 overflow-hidden rounded-[28px] border border-ink-200 bg-surface md:w-auto">
          <div className="skeleton aspect-[4/3] rounded-none" />
          <div className="space-y-2 p-4">
            <div className="skeleton h-4 w-3/4" />
            <div className="skeleton h-3 w-1/2" />
            <div className="skeleton h-10 w-full rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ProfessionalRailSkeleton() {
  return (
    <div className="mt-4 flex gap-4 overflow-hidden md:grid md:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2].map((item) => (
        <div key={item} className="w-[270px] shrink-0 rounded-[28px] border border-ink-200 bg-surface p-5 md:w-auto">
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
  );
}
