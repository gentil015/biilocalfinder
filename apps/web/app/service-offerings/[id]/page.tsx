import type { Metadata } from 'next';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { BadgeCheck, ChevronRight, Clock, MapPin, Star } from 'lucide-react';
import { offeringsApi } from '@/lib/api';
import { BookingPath } from '@/components/booking-path';
import { RequestServiceLink, ServicePricePanel } from '@/components/pricing';
import { Panel } from '@/components/ui/page';
import {
  SITE_NAME,
  SITE_URL,
  absoluteImageUrl,
  absoluteUrl,
  truncateText,
} from '@/lib/seo';
import { jsonLd } from '@/lib/json-ld';

export const dynamic = 'force-dynamic';

const getOffering = cache((id: string) => offeringsApi.getPublic(id));

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  try {
    const offering: any = await getOffering(id);
    const provider = offering.provider;
    const serviceName = offering.title || offering.service?.name || 'Local service';
    const city = provider?.location?.city;
    const title = `${serviceName}${provider?.businessName ? ` by ${provider.businessName}` : ''}${
      city ? ` in ${city}` : ''
    }`;
    const description = truncateText(
      offering.description ||
        `Request ${serviceName} from ${provider?.businessName ?? 'a local provider'}${
          city ? ` in ${city}` : ' near you'
        }. Compare a clear quote and book directly on ${SITE_NAME}.`,
    );
    const canonical = `/service-offerings/${offering.id}`;
    const image = absoluteImageUrl(provider?.logoUrl ?? provider?.user?.avatarUrl);
    const keywords = [
      serviceName,
      provider?.businessName,
      provider?.location?.city,
      offering.service?.category?.name,
      'local service Rwanda',
      'request a quote',
    ].filter(Boolean) as string[];

    return {
      title,
      description,
      keywords,
      alternates: { canonical },
      openGraph: {
        type: 'website',
        title,
        description,
        url: absoluteUrl(canonical),
        siteName: SITE_NAME,
        ...(image ? { images: [{ url: image, alt: serviceName }] } : {}),
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
        ...(image ? { images: [image] } : {}),
      },
      robots: { index: true, follow: true },
    };
  } catch {
    return { title: 'Service offering', robots: { index: false, follow: false } };
  }
}

function displayValue(v: any): string | null {
  if (v.booleanValue !== null) return v.booleanValue ? 'Yes' : 'No';
  if (v.jsonValue?.length) return v.jsonValue.join(', ');
  if (v.numberValue !== null) return String(v.numberValue);
  return v.textValue ?? null;
}

export default async function ServiceOfferingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let offering: any;
  try {
    offering = await getOffering(id);
  } catch {
    notFound();
  }

  const provider = offering.provider;
  const providerImage = provider.logoUrl ?? provider.user?.avatarUrl ?? null;
  const verified = provider.verificationStatus === 'VERIFIED';
  const adminVerified = !!provider.adminVerified;
  const requestHref = `/requests/new?providerId=${provider.id}&serviceOfferingId=${offering.id}&serviceId=${offering.service.id}`;
  const serviceName = offering.title || offering.service?.name || 'Local service';
  const serviceUrl = absoluteUrl(`/service-offerings/${offering.id}`);
  const providerUrl = absoluteUrl(`/providers/${provider.id}`);
  const categoryName = offering.service?.category?.name;

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Service',
        '@id': `${serviceUrl}#service`,
        name: serviceName,
        description: offering.description || `${serviceName} offered by ${provider.businessName}.`,
        url: serviceUrl,
        ...(categoryName ? { serviceType: categoryName } : {}),
        provider: {
          '@type':
            provider.providerType === 'BUSINESS' || provider.providerType === 'AGENCY'
              ? 'LocalBusiness'
              : 'ProfessionalService',
          '@id': `${providerUrl}#business`,
          name: provider.businessName,
          url: providerUrl,
          ...(providerImage ? { image: absoluteImageUrl(providerImage) } : {}),
          ...(provider.location?.city
            ? {
                address: {
                  '@type': 'PostalAddress',
                  addressLocality: provider.location.city,
                  addressCountry: provider.location.country || 'RW',
                },
              }
            : {}),
        },
        ...(provider.location?.city ? { areaServed: provider.location.city } : {}),
        ...(Number(provider.reviewCount) > 0 && Number(provider.rating) > 0
          ? {
              aggregateRating: {
                '@type': 'AggregateRating',
                ratingValue: Number(provider.rating),
                reviewCount: Number(provider.reviewCount),
                bestRating: 5,
                worstRating: 1,
              },
            }
          : {}),
        ...(offering.basePrice != null && offering.currency
          ? {
              offers: {
                '@type': 'Offer',
                url: serviceUrl,
                price: Number(offering.basePrice),
                priceCurrency: offering.currency,
                availability: 'https://schema.org/InStock',
              },
            }
          : {}),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          ...(categoryName
            ? [
                {
                  '@type': 'ListItem',
                  position: 2,
                  name: categoryName,
                  item: `${SITE_URL}/search?q=${encodeURIComponent(categoryName)}`,
                },
              ]
            : []),
          {
            '@type': 'ListItem',
            position: categoryName ? 3 : 2,
            name: serviceName,
            item: serviceUrl,
          },
        ],
      },
    ],
  };

  const attributes = (offering.attributeValues ?? [])
    .map((v: any) => ({ id: v.id, label: v.categoryAttribute?.name, display: displayValue(v) }))
    .filter((a: any) => a.display !== null && a.label);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(structuredData) }}
      />
      <main className="page-narrow py-8 pb-28 md:pb-10">
      {/* Provider identity leads, because trust is the reason someone books a
          specific provider rather than a generic listing. */}
      <Link href={`/providers/${provider.id}`} className="group flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-ink-200 text-sm font-bold text-ink-500">
          {providerImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={providerImage}
              alt=""
              className="h-full w-full object-cover"
            />
          ) : (
            provider.businessName?.charAt(0).toUpperCase()
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-sm font-bold text-ink-950 group-hover:text-brand-700">
            <span className="truncate">{provider.businessName}</span>
            {verified && (
              <>
                <BadgeCheck className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                <span className="sr-only">Verified provider</span>
              </>
            )}
            {adminVerified && (
              <>
                <BadgeCheck className="h-4 w-4 shrink-0 text-warning-600" aria-hidden="true" />
                <span className="sr-only">Admin verified provider</span>
              </>
            )}
          </span>
          <span className="mt-0.5 flex items-center gap-1 text-xs text-ink-500">
            View profile
            <ChevronRight className="h-3 w-3" aria-hidden="true" />
          </span>
        </span>
      </Link>

      <h1 className="page-title mt-6">{offering.title || offering.service?.name}</h1>
      {offering.service?.category?.name && (
        <p className="mt-1.5 text-sm font-medium text-ink-500">{offering.service.category.name}</p>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-600">
        {offering.duration && (
          <span className="flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-ink-400" aria-hidden="true" />
            {offering.duration}
          </span>
        )}
        {provider.location?.city && (
          <span className="flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-ink-400" aria-hidden="true" />
            {provider.location.city}
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <span className="flex items-center gap-0.5" aria-hidden="true">
            <Star className="h-4 w-4 fill-rating-400 text-rating-400" />
          </span>
          <span className="tabular font-bold text-ink-900">
            {Number(provider.rating).toFixed(1)}
          </span>
          <span className="sr-only">out of 5</span>
        </span>
      </div>

      {(offering.images?.length ?? 0) > 0 && (
        <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {offering.images.slice(0, 6).map((img: any, i: number) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img loading="lazy" decoding="async"
              key={img.id ?? img.storageKey ?? i}
              src={img.url}
              alt={`${serviceName} photo ${i + 1}`}
              className={`rounded-xl border border-ink-200 object-cover ${i === 0 ? 'col-span-2 h-56 sm:col-span-2 sm:h-64' : 'h-28 sm:h-32'}`}
            />
          ))}
        </div>
      )}

      <ServicePricePanel offering={offering} />

      {offering.description && (
        <p className="prose-copy mt-6 whitespace-pre-line">{offering.description}</p>
      )}

      {attributes.length > 0 && (
        <Panel title="Details" className="mt-7">
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {attributes.map((a: any) => (
              <div
                key={a.id}
                className="flex items-baseline justify-between gap-3 border-b border-ink-100 pb-2.5"
              >
                <dt className="text-xs text-ink-500">{a.label}</dt>
                <dd className="text-right text-xs font-bold text-ink-900">{a.display}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      )}

      <div className="mt-8 hidden md:block">
        <BookingPath variant="inline" showPayNote={false} className="mb-3" />
        <RequestServiceLink href={requestHref} className="btn-primary btn-lg" />
        <p className="mt-3 text-xs leading-relaxed text-ink-500">
          Sending this request is free and does not confirm a booking. The provider quotes first,
          and you pay them directly — never through the platform.
        </p>
      </div>

      <BookingPath
        variant="inline"
        showPayNote={false}
        className="mt-6 md:hidden"
      />

      {/* Mobile keeps the primary action pinned in reach at all times. */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-200 bg-surface/90 p-3 backdrop-blur-xl md:hidden">
        <RequestServiceLink href={requestHref} className="btn-primary btn-lg w-full" />
      </div>
    </main>
    </>
  );
}
