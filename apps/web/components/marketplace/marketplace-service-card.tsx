'use client';

import Link from 'next/link';
import { CheckCircle2, MapPin, Sparkles, Star } from 'lucide-react';
import type { ProviderSearchItem } from '@/lib/api';
import { formatBusinessName } from '@/lib/format';
import {
  offeringForProvider,
  offeringTitle,
  providerLocationLabel,
  startingPriceLabel,
} from '@/lib/marketplace';
import { useI18n } from '@/components/locale-provider';
import { useCurrency } from '@/components/currency-provider';

export function MarketplaceServiceCard({
  provider,
  offerings,
  href,
}: {
  provider: ProviderSearchItem;
  offerings: any[] | null;
  href?: string;
}) {
  const { displayCurrency } = useI18n();
  const { formatMoney } = useCurrency();
  const offering = offeringForProvider(offerings, provider.id);
  const image = offering?.images?.[0]?.url ?? null;
  const title = offeringTitle(offering, formatBusinessName(provider.businessName));
  const verified = provider.verificationStatus === 'VERIFIED' || !!provider.businessVerified;
  const adminVerified = !!provider.adminVerified;
  const location = providerLocationLabel(provider);
  const rating = provider.reviewCount > 0 ? provider.rating.toFixed(1) : 'New';
  const fromCurrency = provider.currency || displayCurrency;
  const price = provider.startingPrice != null ? `From ${formatMoney(provider.startingPrice, fromCurrency, { maximumFractionDigits: 0 })}` : 'Contact for pricing';

  return (
    <article className="group flex h-full min-w-[260px] max-w-[320px] flex-col overflow-hidden rounded-[20px] border border-ink-200/80 bg-surface shadow-card transition duration-200 hover:-translate-y-1 hover:border-brand-200 hover:shadow-lg active:scale-[0.99] sm:min-w-0 sm:max-w-none">
      <Link href={href ?? `/providers/${provider.id}`} className="block">
        <div className="relative aspect-[4/3] overflow-hidden bg-home-mist">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={image}
              alt={title}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-brand-50 text-brand-600">
              <Sparkles className="h-12 w-12" aria-hidden="true" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-home-night/30 via-transparent to-transparent" />
          <div className="absolute left-3 top-3 flex flex-col items-start gap-1">
            {verified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-surface/96 px-2.5 py-1 text-[11px] font-bold text-brand-800 shadow-sm backdrop-blur">
                <CheckCircle2 className="h-3.5 w-3.5 text-rating-500" aria-hidden="true" />
                Verified
              </span>
            )}
            {adminVerified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-surface/96 px-2.5 py-1 text-[11px] font-bold text-warning-800 shadow-sm backdrop-blur">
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
            <p className="line-clamp-2 font-display text-[17px] font-bold leading-snug tracking-tight text-ink-950">
              {title}
            </p>
            <p className="mt-1 truncate text-sm font-medium text-ink-500">{formatBusinessName(provider.businessName)}</p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-500">
          {provider.reviewCount > 0 ? (
            <span className="inline-flex items-center gap-1 font-bold text-ink-800">
              <Star className="h-3.5 w-3.5 fill-rating-400 text-rating-400" aria-hidden="true" />
              {rating}
              <span className="font-medium text-ink-500">({provider.reviewCount})</span>
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
            {location}
          </span>
        </div>

        <div className="mt-auto pt-4">
          <p className="text-sm font-bold tabular text-ink-950">{price}</p>
          <Link
            href={`/requests/new?providerId=${encodeURIComponent(provider.id)}${offering?.id ? `&serviceOfferingId=${encodeURIComponent(offering.id)}` : ''}${offering?.serviceId ? `&serviceId=${encodeURIComponent(offering.serviceId)}` : ''}`}
            className="btn-primary mt-3 h-11 w-full rounded-[14px]"
          >
            Book Now
          </Link>
        </div>
      </div>
    </article>
  );
}
