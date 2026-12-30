import type { Metadata } from 'next';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import Link from '@/components/link';
import { ChevronRight, Clock, MapPin, Star } from 'lucide-react';
import { ApiError, offeringsApi } from '@/lib/api';
import { BookingPath } from '@/components/booking-path';
import { FreeNote, RequestServiceLink, ServicePhotos, ServicePricePanel } from '@/components/pricing';
import { TradePicture } from '@/components/trade-picture';
import { Avatar } from '@/components/ui/avatar';
import { VerificationLabel } from '@/components/verification-badge';
import {
  SHARE_IMAGE,
  SITE_NAME,
  SITE_URL,
  absoluteImageUrl,
  absoluteUrl,
  truncateText,
} from '@/lib/seo';
import { jsonLd } from '@/lib/json-ld';
import { servicePath } from '@/lib/service-pages';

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

    return {
      title,
      description,
      alternates: { canonical },
      openGraph: {
        type: 'website',
        title,
        description,
        url: absoluteUrl(canonical),
        siteName: SITE_NAME,
        images: [image ? { url: image, alt: serviceName } : SHARE_IMAGE],
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
        images: [image ?? SHARE_IMAGE.url],
      },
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
  } catch (error) {
    // Only a missing service is "not found". When the API is away, an error
    // page keeps search engines from dropping the address.
    if (error instanceof ApiError && error.status < 500) notFound();
    throw error;
  }

  const provider = offering.provider;
  const providerImage = provider.logoUrl ?? provider.user?.avatarUrl ?? null;
  const requestHref = `/requests/new?providerId=${provider.id}&serviceOfferingId=${offering.id}&serviceId=${offering.service.id}`;
  const serviceName = offering.title || offering.service?.name || 'Local service';
  const serviceUrl = absoluteUrl(`/service-offerings/${offering.id}`);
  const providerUrl = absoluteUrl(`/providers/${provider.id}`);
  const categoryName = offering.service?.category?.name;
  const categoryPath = servicePath(offering.service?.category?.slug);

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
          ...(categoryPath
            ? [
                {
                  '@type': 'ListItem',
                  position: 2,
                  name: categoryName,
                  item: absoluteUrl(categoryPath!),
                },
              ]
            : []),
          {
            '@type': 'ListItem',
            position: categoryPath ? 3 : 2,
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
      <main className="page-shell py-6 pb-32 md:py-10">
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12">
          <div className="min-w-0">
            {!offering.images?.length && (
              <TradePicture words={[serviceName, categoryName]} className="mb-6 h-52 w-full rounded-3xl sm:h-72" />
            )}
            {categoryName && (
              <p className="text-md font-medium text-ink-600">
                {categoryPath ? <Link href={categoryPath} className="underline-offset-4 hover:underline">{categoryName}</Link> : categoryName}
              </p>
            )}
            <h1 className="page-title mt-1">{serviceName}</h1>
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-md text-ink-700">
              {offering.duration && (
                <li className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-ink-500" aria-hidden="true" />
                  {offering.duration}
                </li>
              )}
              {provider.location?.city && (
                <li className="flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-ink-500" aria-hidden="true" />
                  {provider.location.city}
                </li>
              )}
            </ul>

            <ServicePhotos images={offering.images ?? []} name={serviceName} />

            {offering.description && (
              <p className="wrap-anywhere mt-6 max-w-prose whitespace-pre-line text-ink-800">{offering.description}</p>
            )}

            {attributes.length > 0 && (
              <dl className="detail-list mt-6 border-t border-ink-200">
                {attributes.map((a: any) => (
                  <div key={a.id} className="detail-row">
                    <dt className="detail-key">{a.label}</dt>
                    <dd className="detail-value">{a.display}</dd>
                  </div>
                ))}
              </dl>
            )}

            <BookingPath className="mt-10" />
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24">
            <div className="surface-card p-5">
              <ServicePricePanel offering={offering} />
              <RequestServiceLink href={requestHref} className="btn-primary btn-lg mt-5 hidden w-full md:inline-flex" />
              <FreeNote />
            </div>
            <Link href={`/providers/${provider.id}`} className="surface-card-interactive flex items-center gap-4 p-4">
              <Avatar src={providerImage} name={provider.businessName} className="h-14 w-14 text-lg" />
              <span className="min-w-0 flex-1">
                <span className="card-title block">{provider.businessName}</span>
                {Number(provider.reviewCount) > 0 && Number(provider.rating) > 0 && (
                  <span className="tabular mt-0.5 flex items-center gap-1 text-md text-ink-700">
                    <Star className="h-4 w-4 fill-rating-400 text-rating-400" aria-hidden="true" />
                    <span className="font-semibold text-ink-950">{Number(provider.rating).toFixed(1)}</span>
                    ({provider.reviewCount})
                  </span>
                )}
                <VerificationLabel status={provider.verificationStatus} adminVerified={!!provider.adminVerified} />
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-ink-400" aria-hidden="true" />
            </Link>
          </aside>
        </div>

        {/* The main action stays in reach of a thumb. */}
        <div className="fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-30 border-t border-ink-200 bg-surface px-4 py-2 md:hidden">
          <RequestServiceLink href={requestHref} className="btn-primary btn-lg w-full" />
        </div>
      </main>
    </>
  );
}
