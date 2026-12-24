'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ChevronDown, Clock, MapPin, Star } from 'lucide-react';
import { useCurrency } from '@/components/currency-provider';
import { FavoriteButton } from '@/components/favorite-button';
import { useI18n } from '@/components/locale-provider';
import { MessageProviderButton } from '@/components/message-provider-button';
import { PortfolioGallery } from '@/components/portfolio-gallery';
import { OfferingPriceLabel } from '@/components/pricing';
import { ProviderContactDetails } from '@/components/provider-contact';
import { ProviderLocationMap } from '@/components/provider-location-map';
import { ReportButton } from '@/components/report-button';
import { ServesYourAreaCheck } from '@/components/serves-your-area-check';
import { VerificationLabel } from '@/components/verification-badge';
import { formatAddress, formatBusinessName, formatDisplayName, formatInitials } from '@/lib/format';

const FIRST_REVIEWS = 3;
const FIRST_SERVICES = 6;

/**
 * A provider's public page, in the order a client decides: who is this and are
 * they trusted, what do they do and cost, what does the work look like, what do
 * others say. Everything else is there, folded away.
 */
export function ProviderProfileView({ provider, reviewSummary }: { provider: any; reviewSummary: any | null }) {
  const { translateMessage: tr, formats } = useI18n();
  const { formatMoney } = useCurrency();
  const [allReviews, setAllReviews] = useState(false);
  const [allServices, setAllServices] = useState(false);

  const name = formatBusinessName(provider.businessName);
  const avatarUrl = provider.logoUrl ?? provider.user?.avatarUrl;
  const services: any[] = provider.services ?? [];
  const reviews: any[] = provider.reviews ?? [];
  const reviewCount = reviewSummary?.count ?? 0;
  const photos = (provider.portfolios ?? []).filter((project: any) => project.images?.length > 0);
  const city = formatAddress(provider.location?.city) || formatAddress(provider.location?.label);
  const availability = provider.availability;
  const askHref = `/requests/new?providerId=${provider.id}`;
  const about = [provider.description, provider.bio].filter(Boolean).filter((text, i, all) => all.indexOf(text) === i);

  const available = !availability || availability.paused || !availability.nextAvailableDate
    ? null
    : availability.availableToday
      ? tr('Available today')
      : availability.availableTomorrow
        ? tr('Available tomorrow')
        : `${tr('Next available')}: ${formats.date(availability.nextAvailableDate)}`;

  const cheapest = services
    .filter((s) => s.basePrice != null)
    .sort((a, b) => Number(a.basePrice) - Number(b.basePrice))[0];

  return (
    <main className="page-shell pb-28 pt-5 md:pb-12 md:pt-8">
      <div className="mx-auto max-w-3xl space-y-8">
        <header className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="flex min-w-0 flex-1 gap-4">
            <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-brand-700 font-display text-2xl font-extrabold text-white dark:text-home-night">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                formatInitials(provider.businessName)
              )}
            </span>
            <div className="min-w-0">
              <h1 className="page-title text-balance">{name}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-ink-600">
                <VerificationLabel
                  status={provider.verificationStatus}
                  businessVerified={provider.businessVerified}
                  adminVerified={provider.adminVerified}
                />
                <a href="#reviews" className="inline-flex items-center gap-1 font-semibold text-ink-900">
                  <Star className="h-4 w-4 fill-rating-400 text-rating-400" aria-hidden="true" />
                  {reviewCount > 0 ? `${Number(reviewSummary.overall).toFixed(1)} (${reviewCount})` : tr('New')}
                </a>
                {city && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-4 w-4 text-ink-400" aria-hidden="true" />
                    {city}
                  </span>
                )}
                {available && (
                  <span className="inline-flex items-center gap-1 font-semibold text-success-700">
                    <Clock className="h-4 w-4" aria-hidden="true" />
                    {available}
                  </span>
                )}
              </div>
              <p className="mt-2 text-sm text-ink-600">
                {[
                  provider.yearsOfExperience > 0 && `${tr('Years of experience')}: ${provider.yearsOfExperience}`,
                  provider.completedJobCount > 0 && `${tr('Jobs done here')}: ${provider.completedJobCount}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
          </div>

          <div className="hidden w-56 shrink-0 flex-col gap-2 md:flex">
            <Link href={askHref} className="btn-primary">{tr('Ask for a price')}</Link>
            <MessageProviderButton providerId={provider.id} providerName={name} className="btn-secondary" label={tr('Message')} />
            <FavoriteButton providerId={provider.id} className="btn-ghost" />
          </div>
        </header>

        <div className="md:hidden">
          <FavoriteButton providerId={provider.id} className="btn-secondary w-full" />
        </div>

        <section id="services" className="scroll-mt-20" aria-labelledby="services-heading">
          <h2 id="services-heading" className="section-title">{tr('Services & prices')}</h2>
          {services.length === 0 ? (
            <p className="mt-3 text-sm text-ink-600">{tr('No services listed yet. Send a message to ask.')}</p>
          ) : (
            <ul className="surface-card mt-4 divide-y divide-ink-100">
              {(allServices ? services : services.slice(0, FIRST_SERVICES)).map((offering) => (
                <li key={offering.id} className="p-4 sm:flex sm:items-center sm:gap-5 sm:p-5">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold text-ink-950">
                      <Link href={`/service-offerings/${offering.id}`} className="hover:text-brand-700">
                        {offering.title || offering.service?.name}
                      </Link>
                    </h3>
                    <p className="mt-0.5 font-semibold text-brand-700"><OfferingPriceLabel offering={offering} /></p>
                    {offering.description && <p className="mt-1.5 line-clamp-3 text-sm text-ink-600">{offering.description}</p>}
                  </div>
                  <Link
                    href={`${askHref}&serviceOfferingId=${offering.id}`}
                    aria-label={`${tr('Ask for a price')}: ${offering.title || offering.service?.name}`}
                    className="btn-secondary mt-3 w-full sm:mt-0 sm:w-auto"
                  >
                    {tr('Ask for a price')}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {!allServices && services.length > FIRST_SERVICES && (
            <button type="button" onClick={() => setAllServices(true)} className="btn-secondary mt-3 w-full">
              {tr('Show all')} ({services.length})
            </button>
          )}
        </section>

        {photos.length > 0 && (
          <section aria-labelledby="photos-heading">
            <h2 id="photos-heading" className="section-title mb-4">{tr('Photos')}</h2>
            <PortfolioGallery projects={photos} />
          </section>
        )}

        {about.length > 0 && (
          <section aria-labelledby="about-heading">
            <h2 id="about-heading" className="section-title">{tr('About')}</h2>
            {about.map((text) => (
              <p key={text} className="mt-3 whitespace-pre-line leading-relaxed text-ink-700">{text}</p>
            ))}
          </section>
        )}

        <section id="reviews" className="scroll-mt-20" aria-labelledby="reviews-heading">
          <h2 id="reviews-heading" className="section-title">{tr('Reviews')}</h2>
          {reviews.length === 0 ? (
            <p className="mt-3 text-sm text-ink-600">{tr('No reviews yet. Only clients who finished a job can write one.')}</p>
          ) : (
            <>
              {reviewCount > 0 && (
                <p className="mt-2 text-sm text-ink-600">
                  <strong className="text-lg text-ink-950">{Number(reviewSummary.overall).toFixed(1)}</strong> / 5 · {reviewCount}{' '}
                  {tr(reviewCount === 1 ? 'review' : 'reviews')}. {tr('Only clients who finished a job can write one.')}
                </p>
              )}
              <ul className="mt-4 space-y-3">
                {(allReviews ? reviews : reviews.slice(0, FIRST_REVIEWS)).map((review) => {
                  const author = formatDisplayName(
                    `${review.client?.user?.firstName ?? ''} ${review.client?.user?.lastName ?? ''}`.trim(),
                  );
                  return (
                    <li key={review.id} className="surface-card p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-ink-900">{author || tr('Client')}</p>
                        <p className="flex items-center gap-1 text-sm font-semibold text-ink-900">
                          <Star className="h-4 w-4 fill-rating-400 text-rating-400" aria-hidden="true" />
                          {review.rating}
                          <span className="ml-1 font-normal text-ink-500">{formats.date(review.createdAt)}</span>
                        </p>
                      </div>
                      {review.comment && <p className="wrap-anywhere mt-2 text-sm leading-relaxed text-ink-700">{review.comment}</p>}
                      {review.images?.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {review.images.map((image: any) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img key={image.id} src={image.url} alt="" loading="lazy" className="h-16 w-16 rounded-xl object-cover" />
                          ))}
                        </div>
                      )}
                      {review.providerResponse && (
                        <div className="mt-3 rounded-xl bg-ink-50 p-3 text-sm text-ink-700">
                          <p className="mb-1 font-semibold text-ink-900">{tr('Reply from')} {name}</p>
                          <p className="wrap-anywhere">{review.providerResponse.text}</p>
                        </div>
                      )}
                      <div className="mt-2">
                        <ReportButton targetType="REVIEW" targetId={review.id} label={tr('Report review')} />
                      </div>
                    </li>
                  );
                })}
              </ul>
              {!allReviews && reviews.length > FIRST_REVIEWS && (
                <button type="button" onClick={() => setAllReviews(true)} className="btn-secondary mt-3 w-full">
                  {tr('Show all')} ({reviews.length})
                </button>
              )}
            </>
          )}
        </section>

        <section className="surface-card divide-y divide-ink-100">
          <Fold title={tr('Contact')}>
            <ul className="space-y-3"><ProviderContactDetails providerId={provider.id} /></ul>
            <p className="mt-3 text-sm text-ink-600">{tr('Phone and email are shared after you agree on a job.')}</p>
          </Fold>
          {availability?.weekly && (
            <Fold title={tr('Working hours')}>
              <dl className="space-y-2 text-sm">
                {availability.weekly.map((day: any) => (
                  <div key={day.dayOfWeek} className="flex justify-between gap-4">
                    <dt className="text-ink-600">{tr(day.day)}</dt>
                    <dd className="font-semibold text-ink-900">{day.hours === 'Unavailable' ? tr('Closed') : day.hours}</dd>
                  </div>
                ))}
              </dl>
            </Fold>
          )}
          {provider.location?.latitude != null && (
            <Fold title={tr('Where they work')}>
              <div className="mb-3 overflow-hidden rounded-xl border border-ink-200">
                <ProviderLocationMap
                  latitude={provider.location.latitude}
                  longitude={provider.location.longitude}
                  serviceAreas={provider.serviceAreas}
                />
              </div>
              <ServesYourAreaCheck providerId={provider.id} />
            </Fold>
          )}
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

        <ReportButton targetType="PROVIDER" targetId={provider.id} label={tr('Report this provider')} />
      </div>

      <div className="fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-20 border-t border-ink-200 bg-surface p-3 md:hidden">
        <div className="flex items-center gap-2">
          {cheapest && (
            <p className="min-w-0 flex-1 text-xs leading-tight text-ink-500">
              {tr('From')}
              <span className="block truncate text-sm font-bold text-ink-950">
                {formatMoney(cheapest.basePrice, cheapest.currency, { maximumFractionDigits: 0 })}
              </span>
            </p>
          )}
          <MessageProviderButton providerId={provider.id} providerName={name} className="btn-secondary" label={tr('Message')} showIcon={false} />
          <Link href={askHref} className="btn-primary">{tr('Ask for a price')}</Link>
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
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-4 font-semibold text-ink-900 sm:px-5">
        {title}
        <ChevronDown className="h-4 w-4 text-ink-400 transition group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="px-4 pb-5 sm:px-5">{opened && children}</div>
    </details>
  );
}

function History({ items }: { items: { id: string; title: string; place: string; dates: string; text?: string | null }[] }) {
  return (
    <ul className="space-y-4 text-sm">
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
