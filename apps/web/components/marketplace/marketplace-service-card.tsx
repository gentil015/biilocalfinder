'use client';

import Link from 'next/link';
import { CheckCircle2, MapPin, Star } from 'lucide-react';
import type { ProviderSearchItem } from '@/lib/api';
import { formatBusinessName } from '@/lib/format';
import {
  categoryImageForText,
  offeringForProvider,
  offeringTitle,
  providerLocationLabel,
  startingPriceLabel,
} from '@/lib/marketplace';

export function MarketplaceServiceCard({
  provider,
  offerings,
  href,
}: {
  provider: ProviderSearchItem;
  offerings: any[] | null;
  href?: string;
}) {
  const offering = offeringForProvider(offerings, provider.id);
  const image = offering?.images?.[0]?.url || categoryImageForText(offering?.service?.name || provider.businessName);
  const title = offeringTitle(offering, formatBusinessName(provider.businessName));
  const verified = provider.verificationStatus === 'VERIFIED' || !!provider.businessVerified;
  const adminVerified = !!provider.adminVerified;
  const location = providerLocationLabel(provider);
  const rating = provider.reviewCount > 0 ? provider.rating.toFixed(1) : 'New';
  const price = startingPriceLabel(provider.startingPrice, provider.currency);

  return (
    <article className="group flex h-full min-w-[260px] max-w-[320px] flex-col overflow-hidden rounded-[28px] border border-ink-200/80 bg-surface shadow-[0_10px_30px_-20px_rgba(6,78,59,0.35)] transition duration-200 hover:-translate-y-1 hover:border-brand-200 hover:shadow-[0_20px_45px_-28px_rgba(6,78,59,0.45)] sm:min-w-0 sm:max-w-none">
      <Link href={href ?? `/providers/${provider.id}`} className="block">
        <div className="relative aspect-[4/3] overflow-hidden bg-home-mist">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image}
            alt={title}
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-home-night/20 via-transparent to-transparent" />
          <div className="absolute left-3 top-3 flex flex-col items-start gap-1">
            {verified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-surface/95 px-2.5 py-1 text-[11px] font-bold text-brand-800 shadow-sm backdrop-blur">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Verified
              </span>
            )}
            {adminVerified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-warning-50/95 px-2.5 py-1 text-[11px] font-bold text-warning-800 shadow-sm backdrop-blur">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Admin verified
              </span>
            )}
          </div>
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-display text-[17px] font-extrabold tracking-tight text-ink-950">
              {title}
            </p>
            <p className="mt-1 truncate text-sm font-medium text-ink-500">{formatBusinessName(provider.businessName)}</p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink-500">
          <span className="inline-flex items-center gap-1 font-bold text-ink-800">
            <Star className="h-3.5 w-3.5 fill-rating-400 text-rating-400" aria-hidden="true" />
            {rating}
          </span>
          {provider.reviewCount > 0 && <span>({provider.reviewCount} reviews)</span>}
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
            {location}
          </span>
        </div>

        <p className="mt-4 text-sm font-bold text-brand-800">{price}</p>

        <Link
          href={`/requests/new?providerId=${encodeURIComponent(provider.id)}${offering?.id ? `&serviceOfferingId=${encodeURIComponent(offering.id)}` : ''}${offering?.serviceId ? `&serviceId=${encodeURIComponent(offering.serviceId)}` : ''}`}
          className="btn-primary mt-4 h-11 w-full rounded-2xl"
        >
          Book Now
        </Link>
      </div>
    </article>
  );
}
