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
  const offering = offeringForProvider(offerings, provider.id);
  const verified = provider.verificationStatus === 'VERIFIED' || !!provider.businessVerified;
  const adminVerified = !!provider.adminVerified;
  const description = provider.description || provider.bio;

  return (
    <article className="flex h-full min-w-[270px] max-w-[330px] flex-col rounded-[28px] border border-ink-200/80 bg-surface p-5 shadow-[0_10px_30px_-24px_rgba(6,78,59,0.35)] transition duration-200 hover:border-brand-200 hover:shadow-card sm:min-w-0 sm:max-w-none">
      <div className="flex items-start gap-4">
        <ProviderAvatar provider={provider} className="h-14 w-14" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="truncate font-display text-base font-extrabold tracking-tight text-ink-950">
              {formatBusinessName(provider.businessName)}
            </h3>
            {verified && <BadgeCheck className="h-4 w-4 shrink-0 text-brand-700" aria-label="Verified professional" />}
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
        <span className="inline-flex items-center gap-1 font-bold text-ink-800">
          <Star className="h-3.5 w-3.5 fill-rating-400 text-rating-400" aria-hidden="true" />
          {provider.reviewCount > 0 ? provider.rating.toFixed(1) : 'New'}
          {provider.reviewCount > 0 && <span className="font-normal text-ink-400">({provider.reviewCount})</span>}
        </span>
        <span className="inline-flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
          {providerLocationLabel(provider)}
        </span>
      </div>

      <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-ink-600">
        {description || 'Profile details and services are available on their BII LocalFinder profile.'}
      </p>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-5">
        <span className="text-xs font-bold text-ink-800">{startingPriceLabel(provider.startingPrice, provider.currency)}</span>
        <div className="flex flex-wrap gap-2">
          <Link href={`/providers/${provider.id}`} className="btn-secondary btn-sm shrink-0 rounded-xl">
            {actionLabel}
          </Link>
          {booking && (
            <Link
              href={`/requests/new?providerId=${encodeURIComponent(provider.id)}${offering?.id ? `&serviceOfferingId=${encodeURIComponent(offering.id)}` : ''}`}
              className="btn-primary btn-sm shrink-0 rounded-xl"
            >
              Book Now
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
