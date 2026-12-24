import type { Metadata } from 'next';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { ApiError, providersApi, reviewsApi } from '@/lib/api';
import {
  SITE_NAME,
  SITE_URL,
  absoluteImageUrl,
  absoluteUrl,
  providerDescription,
  providerTitle,
} from '@/lib/seo';
import { ProviderProfileView } from '@/components/provider-profile-view';
import { jsonLd } from '@/lib/json-ld';

export const dynamic = 'force-dynamic';

const PROVIDER_FETCH_ATTEMPTS = 3;
const PROVIDER_FETCH_RETRY_DELAY_MS = 300;

// A provider that genuinely doesn't exist should 404, but a temporarily
// unreachable API (Neon cold start, transient 5xx) must not be presented as
// "not found" — retry briefly, then let the error bubble up to Next's error
// boundary instead of calling notFound().
async function loadProvider(id: string) {
  let lastError: unknown;

  for (let attempt = 0; attempt < PROVIDER_FETCH_ATTEMPTS; attempt += 1) {
    try {
      return await providersApi.getPublic(id);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) notFound();
      lastError = error;
      if (error instanceof ApiError && error.status < 500) throw error;
      if (attempt < PROVIDER_FETCH_ATTEMPTS - 1) {
        await new Promise((resolve) => setTimeout(resolve, PROVIDER_FETCH_RETRY_DELAY_MS * (attempt + 1)));
      }
    }
  }

  throw lastError;
}

const getProvider = cache(loadProvider);

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const provider: any = await getProvider(id);
  const title = providerTitle(provider);
  const description = providerDescription(provider);
  const canonical = `/providers/${provider.id}`;
  const image = absoluteImageUrl(provider.logoUrl ?? provider.user?.avatarUrl);

  const serviceNames = (provider.services ?? [])
    .map((offering: any) => offering.title || offering.service?.name)
    .filter(Boolean)
    .slice(0, 6);
  const keywords = [
    provider.businessName,
    ...serviceNames,
    provider.location?.city,
    'local service provider Rwanda',
    'verified provider',
  ].filter(Boolean) as string[];

  return {
    title,
    description,
    keywords,
    alternates: { canonical },
    openGraph: {
      type: 'profile',
      title,
      description,
      url: absoluteUrl(canonical),
      siteName: SITE_NAME,
      ...(image ? { images: [{ url: image, alt: `${provider.businessName} on ${SITE_NAME}` }] } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      ...(image ? { images: [image] } : {}),
    },
    robots: { index: true, follow: true },
  };
}

export default async function ProviderProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Independent requests, so the page waits for the slower one, not both.
  const [provider, reviewSummary]: any[] = await Promise.all([
    getProvider(id),
    reviewsApi.summary(id).catch(() => null),
  ]);

  const services: any[] = provider.services ?? [];
  const avatarUrl = provider.logoUrl ?? provider.user?.avatarUrl;
  const hasSummary = reviewSummary?.count > 0;
  const rating = hasSummary ? Number(reviewSummary.overall) : 0;
  const reviewCount = reviewSummary?.count ?? 0;
  const providerUrl = absoluteUrl(`/providers/${provider.id}`);
  const topCategory = services[0]?.service?.category?.name;
  const schemaType =
    provider.providerType === 'BUSINESS' || provider.providerType === 'AGENCY'
      ? 'LocalBusiness'
      : 'ProfessionalService';

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': schemaType,
        '@id': `${providerUrl}#business`,
        name: provider.businessName,
        description: provider.description || provider.bio || providerDescription(provider),
        url: providerUrl,
        ...(avatarUrl ? { image: absoluteImageUrl(avatarUrl) } : {}),
        ...(provider.phone ? { telephone: provider.phone } : {}),
        ...(provider.location
          ? {
              address: {
                '@type': 'PostalAddress',
                ...(provider.location.city ? { addressLocality: provider.location.city } : {}),
                addressCountry: provider.location.country || 'RW',
              },
            }
          : {}),
        ...(provider.location?.latitude != null && provider.location?.longitude != null
          ? {
              geo: {
                '@type': 'GeoCoordinates',
                latitude: provider.location.latitude,
                longitude: provider.location.longitude,
              },
            }
          : {}),
        ...(provider.serviceAreas?.length
          ? { areaServed: provider.serviceAreas.map((area: any) => area.label) }
          : {}),
        ...(hasSummary
          ? {
              aggregateRating: {
                '@type': 'AggregateRating',
                ratingValue: rating,
                reviewCount,
                bestRating: 5,
                worstRating: 1,
              },
            }
          : {}),
        ...(services.length
          ? {
              hasOfferCatalog: {
                '@type': 'OfferCatalog',
                name: `Services by ${provider.businessName}`,
                itemListElement: services.slice(0, 12).map((offering: any) => ({
                  '@type': 'Offer',
                  ...(offering.id ? { url: absoluteUrl(`/service-offerings/${offering.id}`) } : {}),
                  itemOffered: {
                    '@type': 'Service',
                    name: offering.title || offering.service?.name,
                    ...(offering.description ? { description: offering.description } : {}),
                  },
                  ...(offering.basePrice != null && offering.currency
                    ? { price: Number(offering.basePrice), priceCurrency: offering.currency }
                    : {}),
                })),
              },
            }
          : {}),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          ...(topCategory
            ? [
                {
                  '@type': 'ListItem',
                  position: 2,
                  name: topCategory,
                  item: `${SITE_URL}/search?q=${encodeURIComponent(topCategory)}`,
                },
              ]
            : []),
          {
            '@type': 'ListItem',
            position: topCategory ? 3 : 2,
            name: provider.businessName,
            item: providerUrl,
          },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(structuredData) }}
      />
      <ProviderProfileView provider={provider} reviewSummary={reviewSummary} />
    </>
  );
}
