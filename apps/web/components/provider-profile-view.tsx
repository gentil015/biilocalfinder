'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Check, ChevronDown, Star } from 'lucide-react';
import { AvailabilityBadge } from '@/components/availability-badge';
import { useCurrency } from '@/components/currency-provider';
import { FavoriteButton } from '@/components/favorite-button';
import { useI18n } from '@/components/locale-provider';
import { MessageProviderButton } from '@/components/message-provider-button';
import { PastClients } from '@/components/past-clients';
import { PortfolioGallery } from '@/components/portfolio-gallery';
import type { PastClientWords } from '@/lib/api';
import { hasWork } from '@/lib/portfolio';
import { OfferingPriceLabel } from '@/components/pricing';
import { ProviderContactDetails } from '@/components/provider-contact';
import { ProviderLocationMap } from '@/components/provider-location-map';
import { ReportButton } from '@/components/report-button';
import { ProviderPhoto } from '@/components/provider-photo';
import { ServesYourAreaCheck } from '@/components/serves-your-area-check';
import { VerificationLabel } from '@/components/verification-badge';
import { servicePath } from '@/lib/service-pages';
import { formatAddress, formatBusinessName, formatDisplayName } from '@/lib/format';

const FIRST_REVIEWS = 3;
const FIRST_SERVICES = 6;

/**
 * A provider's public page, in the order a client decides: who is this, what does
 * their work look like, what does it cost, what do others say. The request panel
 * stays in reach; everything else is there, folded away.
 */
export function ProviderProfileView({ provider, reviewSummary, pastClients = [] }: { provider: any; reviewSummary: any | null; pastClients?: PastClientWords[] }) {
  const { translateMessage: tr, formats } = useI18n();
  const { formatMoney } = useCurrency();
  const [allReviews, setAllReviews] = useState(false);
  const [allServices, setAllServices] = useState(false);

  const name = formatBusinessName(provider.businessName);
  const avatarUrl = provider.logoUrl ?? provider.user?.avatarUrl;
  const services: any[] = provider.services ?? [];
  const reviews: any[] = provider.reviews ?? [];
  const reviewCount = reviewSummary?.count ?? 0;
  const photos = (provider.portfolios ?? []).filter(hasWork);
  const city = formatAddress(provider.location?.city) || formatAddress(provider.location?.label);
  const availability = provider.availability;
  const askHref = `/requests/new?providerId=${provider.id}`;
  const about = [provider.description, provider.bio].filter(Boolean).filter((text, i, all) => all.indexOf(text) === i);

  const cheapest = services
    .filter((s) => s.basePrice != null)
    .sort((a, b) => Number(a.basePrice) - Number(b.basePrice))[0];

  const categories = [
    ...new Map(services.map((s) => [servicePath(s.service?.category?.slug), s.service?.category?.name as string])),
  ].filter(([path]) => path);

  const facts = [
    city,
    provider.yearsOfExperience > 0 && `${tr('Years of experience')}: ${provider.yearsOfExperience}`,
    provider.completedJobCount > 0 && `${tr('Jobs done here')}: ${provider.completedJobCount}`,
  ].filter(Boolean);
  const verified = provider.verificationStatus === 'VERIFIED';
  const price = cheapest && formatMoney(cheapest.basePrice, cheapest.currency, { maximumFractionDigits: 0 });

  return (
    <main className="page-shell pb-28 pt-4 md:pb-16 md:pt-6">
      <header className="flex flex-col overflow-hidden rounded-3xl bg-ink-100 sm:flex-row-reverse sm:items-center">
        <ProviderPhoto src={avatarUrl} name={name} words={[...services.map((s) => s.title || s.service?.name), provider.description]} className="h-64 shrink-0 sm:h-72 sm:w-72 lg:w-96" />
        <div className="min-w-0 flex-1 p-5 sm:p-8">
          {categories.length > 0 && (
            <p className="flex flex-wrap gap-x-3 text-sm font-medium text-ink-600">
              {categories.map(([path, label]) => (
                <Link key={path} href={path!} className="-my-1 inline-flex min-h-8 items-center underline-offset-4 hover:underline">{tr(label)}</Link>
              ))}
            </p>
          )}
          <h1 className="page-title">{name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <a href="#reviews" className="tabular -my-2.5 inline-flex min-h-11 items-center gap-1 font-semibold text-ink-950">
              <Star className="h-4 w-4 fill-rating-400 text-rating-400" aria-hidden="true" />
              {reviewCount > 0 ? (
                <>
                  {Number(reviewSummary.overall).toFixed(1)}
                  <span className="font-normal text-ink-600">
                    ({reviewCount} {tr(reviewCount === 1 ? 'review' : 'reviews')})
                  </span>
                </>
              ) : (
                <span className="font-normal text-ink-600">{tr('No reviews yet')}</span>
              )}
            </a>
            <VerificationLabel status={provider.verificationStatus} businessVerified={provider.businessVerified} adminVerified={provider.adminVerified} />
          </div>
          {facts.length > 0 && <p className="mt-1.5 text-sm text-ink-600">{facts.join(' · ')}</p>}
          <div className="mt-1.5 lg:hidden">
            <AvailabilityBadge availability={availability} />
          </div>
        </div>
      </header>

      <div className="mt-6 grid gap-10 md:mt-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-12">
        <div className="min-w-0 space-y-10 md:space-y-14">
          <section aria-labelledby="photos-heading">
            <h2 id="photos-heading" className="section-title mb-4">{tr('Their work')}</h2>
            {photos.length > 0 ? (
              <PortfolioGallery projects={photos} />
            ) : (
              <p className="surface-panel body-text p-4">{tr('No photos yet. Ask to see pictures of a similar job.')}</p>
            )}
          </section>

          <section id="services" className="scroll-mt-20" aria-labelledby="services-heading">
            <h2 id="services-heading" className="section-title">{tr('Services and prices')}</h2>
            {services.length === 0 ? (
              <p className="body-text mt-3">{tr('No services listed yet. Send a message to ask.')}</p>
            ) : (
              <ul className="mt-3 divide-y divide-ink-200 border-y border-ink-200">
                {(allServices ? services : services.slice(0, FIRST_SERVICES)).map((offering) => {
                  const title = offering.title || offering.service?.name;
                  return (
                    <li key={offering.id} className="grid gap-x-6 gap-y-3 py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                      <div className="min-w-0">
                        <h3 className="card-title">
                          <Link href={`/service-offerings/${offering.id}`} className="underline-offset-4 hover:underline">
                            {title}
                          </Link>
                        </h3>
                        {offering.description && <p className="body-text mt-1 line-clamp-3">{offering.description}</p>}
                      </div>
                      <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end sm:gap-2">
                        <p className="tabular font-semibold text-ink-950"><OfferingPriceLabel offering={offering} /></p>
                        <Link
                          href={`${askHref}&serviceOfferingId=${offering.id}`}
                          aria-label={`${tr('Ask for a price')}: ${title}`}
                          className="btn-secondary"
                        >
                          {tr('Ask for a price')}
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {!allServices && services.length > FIRST_SERVICES && (
              <button type="button" onClick={() => setAllServices(true)} className="btn-secondary mt-4">
                {tr('Show all services')} ({services.length})
              </button>
            )}
          </section>

          <section id="reviews" className="scroll-mt-20" aria-labelledby="reviews-heading">
            <h2 id="reviews-heading" className="section-title">{tr('Reviews')}</h2>
            <p className="body-text mt-1">
              {reviewCount > 0 && (
                <span className="tabular font-semibold text-ink-950">
                  {Number(reviewSummary.overall).toFixed(1)} / 5 ({reviewCount}).{' '}
                </span>
              )}
              {reviews.length === 0 && `${tr('No reviews yet')}. `}
              {tr('Only clients who finished a job can write one.')}
            </p>
            {reviews.length > 0 && (
              <ul className="mt-3 divide-y divide-ink-200 border-t border-ink-200">
                {(allReviews ? reviews : reviews.slice(0, FIRST_REVIEWS)).map((review) => {
                  const author = formatDisplayName(
                    `${review.client?.user?.firstName ?? ''} ${review.client?.user?.lastName ?? ''}`.trim(),
                  );
                  return (
                    <li key={review.id} className="py-5">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <p className="font-semibold text-ink-950">{author || tr('Client')}</p>
                        <p className="tabular flex items-center gap-1 text-sm text-ink-600">
                          <Star className="h-4 w-4 fill-rating-400 text-rating-400" aria-hidden="true" />
                          <span className="font-semibold text-ink-950">{review.rating}</span>
                          <span>· {formats.date(review.createdAt)}</span>
                        </p>
                      </div>
                      {review.comment && <p className="wrap-anywhere mt-2 max-w-prose text-ink-800">{review.comment}</p>}
                      {review.images?.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {review.images.map((image: any) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img key={image.id} src={image.url} alt={tr('Photo from the client')} loading="lazy" className="h-20 w-20 rounded-lg object-cover" />
                          ))}
                        </div>
                      )}
                      {review.providerResponse && (
                        <div className="mt-3 border-l-2 border-brand-700 pl-4 text-md text-ink-700">
                          <p className="font-semibold text-ink-950">{tr('Reply from')} {name}</p>
                          <p className="wrap-anywhere mt-0.5">{review.providerResponse.text}</p>
                        </div>
                      )}
                      <ReportButton targetType="REVIEW" targetId={review.id} label="Report this review" className="btn-ghost -ml-2 mt-1 !px-2 !text-sm !font-medium !text-ink-600" />
                    </li>
                  );
                })}
              </ul>
            )}
            {!allReviews && reviews.length > FIRST_REVIEWS && (
              <button type="button" onClick={() => setAllReviews(true)} className="btn-secondary mt-2">
                {tr('Show all reviews')} ({reviews.length})
              </button>
            )}
            <PastClients items={pastClients} />
          </section>

          {about.length > 0 && (
            <section aria-labelledby="about-heading">
              <h2 id="about-heading" className="section-title">{tr('About')}</h2>
              {about.map((text) => (
                <p key={text} className="mt-3 max-w-prose whitespace-pre-line text-ink-800">{text}</p>
              ))}
            </section>
          )}

          <section aria-label={tr('More details')} className="divide-y divide-ink-200 border-y border-ink-200">
            {availability?.weekly && (
              <Fold title={tr('Working hours')}>
                <dl className="max-w-sm space-y-2 text-md">
                  {availability.weekly.map((day: any) => (
                    <div key={day.dayOfWeek} className="flex justify-between gap-4">
                      <dt className="text-ink-600">{tr(day.day)}</dt>
                      <dd className="tabular font-medium text-ink-950">{day.hours === 'Unavailable' ? tr('Closed') : day.hours}</dd>
                    </div>
                  ))}
                </dl>
              </Fold>
            )}
            {provider.location?.latitude != null && (
              <Fold title={tr('Where they work')}>
                <div className="isolate mb-3 overflow-hidden rounded-2xl border border-ink-200">
                  <ProviderLocationMap
                    latitude={provider.location.latitude}
                    longitude={provider.location.longitude}
                    serviceAreas={provider.serviceAreas}
                  />
                </div>
                <ServesYourAreaCheck providerId={provider.id} />
              </Fold>
            )}
            <Fold title={tr('Contact')}>
              <ul className="space-y-3"><ProviderContactDetails providerId={provider.id} /></ul>
              <p className="body-text mt-3">{tr('Phone and email are shared after you agree on a job.')}</p>
            </Fold>
            {provider.experiences?.length > 0 && (
              <Fold title={tr('Work experience')}>
                <History
                  items={provider.experiences.map((item: any) => ({
                    id: item.id,
                    title: formatDisplayName(item.title),
                    place: formatDisplayName(item.organization),
                    dates: range(item, formats, tr('now')),
                    text: item.description,
                  }))}
                />
              </Fold>
            )}
            {provider.educations?.length > 0 && (
              <Fold title={tr('Education')}>
                <History
                  items={provider.educations.map((item: any) => ({
                    id: item.id,
                    title: [item.degree, item.fieldOfStudy].filter(Boolean).join(' · ') || formatDisplayName(item.school),
                    place: item.degree || item.fieldOfStudy ? formatDisplayName(item.school) : '',
                    dates: range(item, formats),
                    text: [item.skills?.join(', '), item.description].filter(Boolean).join('\n'),
                  }))}
                />
              </Fold>
            )}
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="surface-card p-5">
            <div className="hidden lg:block">
              {price && (
                <p className="text-md text-ink-600">
                  {tr('From')} <span className="tabular block font-display text-h2 text-ink-950">{price}</span>
                </p>
              )}
            </div>
            <div className="mt-2 hidden lg:block">
              <AvailabilityBadge availability={availability} />
            </div>
            <div className="mt-4 hidden flex-col gap-2 lg:flex">
              <Link href={askHref} className="btn-primary btn-lg">{tr('Request service')}</Link>
              <MessageProviderButton providerId={provider.id} providerName={name} className="btn-secondary" label="Message" />
            </div>
            <div className="lg:mt-2">
              <FavoriteButton providerId={provider.id} className="btn-secondary w-full lg:border-transparent lg:bg-transparent" />
            </div>
            <p className="mt-3 border-t border-ink-200 pt-3 text-sm text-ink-600">
              {tr('Asking is free. You agree the price together and pay the provider directly.')}
            </p>
          </div>

          {verified && (
            <div className="surface-dark overflow-hidden rounded-2xl">
              <div className="p-5">
              <h2 className="card-title !text-white">{tr('What was checked')}</h2>
              <ul className="mt-3 space-y-2 text-md text-white/90">
                <li className="flex gap-2"><Check className="mt-0.5 h-5 w-5 shrink-0 text-sun" aria-hidden="true" />{tr('Our team checked their ID document.')}</li>
                {provider.businessVerified && (
                  <li className="flex gap-2"><Check className="mt-0.5 h-5 w-5 shrink-0 text-sun" aria-hidden="true" />{tr('Our team checked their business papers.')}</li>
                )}
              </ul>
              <Link href="/#verification" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-white underline underline-offset-4">
                {tr('What this means')}
              </Link>
              </div>
            </div>
          )}
          <ReportButton targetType="PROVIDER" targetId={provider.id} label="Report this provider" />
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-20 border-t border-ink-200 bg-surface md:bottom-0 lg:hidden">
        <div className="page-shell flex items-center gap-2 py-2">
          {price && (
            <p className="min-w-0 flex-1 text-xs text-ink-600">
              {tr('From')}
              <span className="tabular block truncate text-md font-semibold text-ink-950">{price}</span>
            </p>
          )}
          <MessageProviderButton providerId={provider.id} providerName={name} className="btn-secondary !px-3" label="Message" iconOnly />
          <Link href={askHref} className={`btn-primary ${price ? '' : 'flex-1'}`}>{tr('Request service')}</Link>
        </div>
      </div>
    </main>
  );
}

function Fold({ title, children }: { title: string; children: React.ReactNode }) {
  // The content mounts on first open, so the map is not downloaded until asked for.
  const [opened, setOpened] = useState(false);
  return (
    <details className="group" onToggle={(event) => event.currentTarget.open && setOpened(true)}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between text-lg font-semibold text-ink-950">
        {title}
        <ChevronDown className="h-5 w-5 text-ink-500 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="pb-6">{opened && children}</div>
    </details>
  );
}

function History({ items }: { items: { id: string; title: string; place: string; dates: string; text?: string | null }[] }) {
  return (
    <ul className="space-y-4 text-md">
      {items.map((item) => (
        <li key={item.id}>
          <p className="font-semibold text-ink-900">{item.title}</p>
          <p className="text-ink-600">{[item.place, item.dates].filter(Boolean).join(' · ')}</p>
          {item.text && <p className="wrap-anywhere mt-1 whitespace-pre-line text-ink-600">{item.text}</p>}
        </li>
      ))}
    </ul>
  );
}

function range(
  item: { startDate?: string | null; endDate?: string | null; isCurrent?: boolean },
  formats: { date: (value: string, options?: Intl.DateTimeFormatOptions) => string },
  now?: string,
) {
  const month = (value: string) => formats.date(value, { month: 'short', year: 'numeric', timeZone: 'UTC' });
  const end = item.isCurrent && now ? now : item.endDate ? month(item.endDate) : '';
  return [item.startDate ? month(item.startDate) : '', end].filter(Boolean).join(' – ');
}
