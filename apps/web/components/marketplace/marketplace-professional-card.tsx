'use client';

import Link from 'next/link';
import { BadgeCheck, MapPin, Star } from 'lucide-react';
import type { ProviderSearchItem } from '@/lib/api';
import { formatBusinessName } from '@/lib/format';
import {
  offeringForProvider,
  offeringTitle,
  providerLocationLabel,
  startingPriceLabel,
} from '@/lib/marketplace';
import { ProviderAvatar } from '@/components/marketplace/provider-avatar';
import { useI18n } from '@/components/locale-provider';
import { useCurrency } from '@/components/currency-provider';

export function MarketplaceProfessionalCard({
  provider,
  offerings,
  categoryHint,
  booking = false,
  actionLabel = 'View Details',
}: {
  provider: ProviderSearchItem;
  offerings: any[] | null;
  categoryHint?: string;
  booking?: boolean;
  actionLabel?: string;
}) {
  const { displayCurrency } = useI18n();
  const { formatMoney } = useCurrency();
  const offering = offeringForProvider(offerings, provider.id);
  const verified = provider.verificationStatus === 'VERIFIED' || !!provider.businessVerified;
  const adminVerified = !!provider.adminVerified;
  const description = provider.description || provider.bio;

  return (
    <article className="group flex h-full min-w-[270px] max-w-[330px] flex-col rounded-[20px] border border-ink-200/80 bg-surface p-5 shadow-card transition duration-200 hover:-translate-y-1 hover:border-brand-200 hover:shadow-lg active:scale-[0.99] sm:min-w-0 sm:max-w-none">
      <div className="flex items-start gap-4">
        <div className="relative">
          <ProviderAvatar provider={provider} className="h-14 w-14 ring-2 ring-canvas" />
          {verified && (
            <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-surface shadow-sm ring-1 ring-ink-100">
              <BadgeCheck className="h-3.5 w-3.5 text-rating-500" aria-hidden="true" />
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="truncate font-display text-[17px] font-bold tracking-tight text-ink-950">
              {formatBusinessName(provider.businessName)}
            </h3>
            {adminVerified && (
              <BadgeCheck className="h-4 w-4 shrink-0 text-warning-600" aria-label="Admin verified professional" />
            )}
          </div>
          <p className="mt-1 text-xs font-semibold text-brand-700">
            {categoryHint ?? offeringTitle(offering, 'Service professional')}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
        {provider.reviewCount > 0 ? (
          <span className="inline-flex items-center gap-1 font-bold text-ink-800">
            <Star className="h-3.5 w-3.5 fill-rating-400 text-rating-400" aria-hidden="true" />
            {provider.rating.toFixed(1)}
            <span className="font-normal text-ink-400">({provider.reviewCount})</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 font-medium text-ink-500">New</span>
        )}
        <span className="inline-flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
          {providerLocationLabel(provider)}
        </span>
      </div>

      <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-ink-600">
        {description || 'Profile details and services are available on their BII LocalFinder profile.'}
      </p>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-5">
        <span className="text-sm font-bold tabular text-ink-950">{provider.startingPrice != null ? `From ${formatMoney(provider.startingPrice, provider.currency || displayCurrency, { maximumFractionDigits: 0 })}` : 'Contact for pricing'}</span>
        <div className="flex flex-wrap gap-2">
          <Link href={`/providers/${provider.id}`} className="btn-secondary btn-sm shrink-0 rounded-[12px]">
            {actionLabel}
          </Link>
          {booking && (
            <Link
              href={`/requests/new?providerId=${encodeURIComponent(provider.id)}${offering?.id ? `&serviceOfferingId=${encodeURIComponent(offering.id)}` : ''}`}
              className="btn-primary btn-sm shrink-0 rounded-[12px]"
            >
              Book Now
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
