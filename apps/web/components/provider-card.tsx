'use client';

import Link from 'next/link';
import { MapPin, Scale, Star, MessageSquareQuote, Tag, Award } from 'lucide-react';
import type { ProviderSearchItem } from '@/lib/api';
import { VerificationBadge } from '@/components/verification-badge';
import { AvailabilityBadge } from '@/components/availability-badge';
import type { CompareSelection } from '@/components/compare-tray';
import { useI18n } from '@/components/locale-provider';
import { useCurrency } from '@/components/currency-provider';
import { formatBusinessName, formatInitials } from '@/lib/format';

/**
 * The single most repeated object in the product.
 *
 * Reading order is deliberate and matches how a buyer actually decides:
 *   trust (name + verification) → proof (rating) → proximity (distance,
 *   coverage) → timing (availability) → price.
 *
 * The whole card is a link via a stretched pseudo-element rather than an
 * <a> wrapping the card, so the text inside stays selectable and the compare
 * toggle can sit above the hit area as a real sibling button.
 */
export function ProviderCard({ provider, compare }: { provider: ProviderSearchItem; compare?: CompareSelection }) {
  const { t, translateMessage: tr, displayCurrency } = useI18n();
  const { formatMoney } = useCurrency();
  const selected = compare?.isSelected(provider.id) ?? false;
  const displayName = formatBusinessName(provider.businessName);
  const initial = formatInitials(provider.businessName);
  const currencyCode = provider.currency || displayCurrency;

  return (
    <article
      className={`surface-card-interactive group relative flex flex-col p-4 sm:p-5 ${
        selected ? '!border-brand-400 !ring-4 !ring-brand-500/10' : ''
      }`}
    >
      <Link
        href={`/providers/${provider.id}`}
        className="flex min-w-0 flex-1 gap-4 after:absolute after:inset-0 after:content-[''] sm:gap-5"
      >
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-brand-600 to-brand-800 ring-1 ring-inset ring-black/5 sm:h-[72px] sm:w-[72px]">
          {provider.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img loading="lazy" decoding="async" src={provider.avatarUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center font-display text-2xl font-extrabold text-white dark:text-home-night">
              {initial}
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 pr-9">
            <h3 className="body-strong truncate text-[15px] tracking-tight text-ink-950" title={displayName}>{displayName}</h3>
            <VerificationBadge
              status={provider.verificationStatus}
              businessVerified={provider.businessVerified}
              adminVerified={provider.adminVerified}
            />
          </div>

          {!!provider.serviceNames?.length && (
            <p className="mt-0.5 line-clamp-2 text-sm font-semibold text-brand-700">
              {provider.serviceNames.join(' · ')}
            </p>
          )}

          {/* Rating is the strongest single signal on the card, so it gets the
              heaviest type in the body. */}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm">
            <span className="rating-text flex items-center gap-1">
              <Star className="h-3.5 w-3.5 fill-rating-400 text-rating-400" aria-hidden="true" />
              {provider.reviewCount > 0 ? provider.rating.toFixed(1) : tr('New')}
            </span>
            {provider.reviewCount > 0 && <span className="text-ink-400">({provider.reviewCount})</span>}
            {!!provider.verifiedReviewCount && provider.verifiedReviewCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-success-50 px-1.5 py-px text-2xs font-bold text-success-700">
                <MessageSquareQuote className="h-3 w-3" aria-hidden="true" />
                {t('providerCard.verified', { count: provider.verifiedReviewCount })}
              </span>
            )}
          </div>

          {(provider.description || provider.bio) && (
            <p className="body-text mt-2 line-clamp-2">
              {provider.description || provider.bio}
            </p>
          )}

          <div className="meta-text mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            {provider.distanceKm != null && (
              <span className="inline-flex items-center gap-1 font-medium">
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {t('providerCard.distance', { distance: provider.distanceKm.toFixed(1) })}
              </span>
            )}
            {provider.servesArea && (
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 font-semibold text-brand-700">
                {t('providerCard.servesArea')}
              </span>
            )}
            {!!provider.yearsOfExperience && provider.yearsOfExperience > 0 && (
              <span className="inline-flex items-center gap-1 font-medium">
                <Award className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {t('providerCard.yearsExperience', { count: provider.yearsOfExperience })}
              </span>
            )}
            <AvailabilityBadge availability={provider.availability} />
          </div>
        </div>
      </Link>

      {/* Price sits on its own baseline below a hairline so a column of
          results reads as a scannable price list. */}
      <div className="mt-3 flex items-end justify-between gap-3 border-t border-ink-100 pt-3">
        <p className="price-text flex items-center gap-1.5">
          {provider.startingPrice != null ? (
            <>
              <span className="text-xs font-medium text-ink-400">{t('providerCard.from')}</span>
              <span className="font-semibold text-ink-950">{formatMoney(provider.startingPrice, currencyCode, { maximumFractionDigits: 0 })}</span>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-ink-500">
              <Tag className="h-3.5 w-3.5" aria-hidden="true" />
              {t('pricing.discuss')}
            </span>
          )}
        </p>
      </div>

      {compare && (
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            compare.toggle(provider.id, displayName);
          }}
          disabled={!selected && compare.isFull}
          title={selected ? t('providerCard.removeFromCompare') : t('providerCard.addToCompare')}
          aria-label={
            selected
              ? t('providerCard.removeAria', { name: displayName })
              : t('providerCard.addAria', { name: displayName })
          }
          className={`absolute right-3 top-3 z-10 inline-flex h-8 w-8 items-center justify-center rounded-lg border transition disabled:opacity-30 ${
            selected
              ? 'border-brand-600 bg-brand-600 text-white dark:text-home-night'
              : 'border-ink-200 bg-surface/90 text-ink-400 backdrop-blur hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700'
          }`}
        >
          <Scale className="h-3.5 w-3.5" />
        </button>
      )}
    </article>
  );
}
