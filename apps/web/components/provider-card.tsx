'use client';

import Link from 'next/link';
import { Check, Plus, Star } from 'lucide-react';
import type { ProviderSearchItem } from '@/lib/api';
import { AvailabilityBadge } from '@/components/availability-badge';
import type { CompareSelection } from '@/components/compare-tray';
import { useCurrency } from '@/components/currency-provider';
import { useI18n } from '@/components/locale-provider';
import { Avatar } from '@/components/ui/avatar';
import { VerificationLabel } from '@/components/verification-badge';
import { formatBusinessName } from '@/lib/format';

/**
 * One provider in a list, in the order a client decides: who, what they do, can
 * I trust them, how far and when, how much. The name is the link and stretches
 * over the card, so Compare can sit beside it as a real button.
 */
export function ProviderCard({ provider, compare }: { provider: ProviderSearchItem; compare?: CompareSelection }) {
  const { t, translateMessage: tr } = useI18n();
  const { formatMoney } = useCurrency();
  const name = formatBusinessName(provider.businessName);
  const selected = compare?.isSelected(provider.id) ?? false;
  const services = provider.serviceNames?.length ? provider.serviceNames.join(', ') : provider.description || provider.bio;

  return (
    <article className={`surface-card-interactive relative flex h-full flex-col ${selected ? '!border-brand-600 ring-1 ring-brand-600' : ''}`}>
      <div className="flex flex-1 gap-4 p-4">
        <Avatar src={provider.avatarUrl} name={name} className="h-[72px] w-[72px] text-xl sm:h-24 sm:w-24 sm:text-2xl" />
        <div className="min-w-0 flex-1">
          <h3 className="card-title line-clamp-2">
            <Link href={`/providers/${provider.id}`} className="after:absolute after:inset-0 after:content-['']">
              {name}
            </Link>
          </h3>
          {services && <p className="mt-0.5 line-clamp-2 text-md text-ink-600 [text-wrap:wrap]">{services}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-700">
            <span className="tabular inline-flex items-center gap-1 font-semibold text-ink-950">
              <Star className="h-4 w-4 fill-rating-400 text-rating-400" aria-hidden="true" />
              {provider.reviewCount > 0 ? (
                <>
                  <span className="sr-only">{tr('Rating')}</span> {provider.rating.toFixed(1)}
                  <span className="font-normal text-ink-600">({provider.reviewCount})</span>
                </>
              ) : (
                <span className="font-normal text-ink-600">{tr('No reviews yet')}</span>
              )}
            </span>
            <VerificationLabel short status={provider.verificationStatus} adminVerified={provider.adminVerified} />
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-600">
            {provider.distanceKm != null && (
              <span className="tabular">{t('providerCard.distance', { distance: provider.distanceKm.toFixed(1) })}</span>
            )}
            <AvailabilityBadge availability={provider.availability} />
          </div>
        </div>
      </div>

      <div className="flex min-h-[52px] items-center justify-between gap-3 border-t border-ink-200 px-4 py-1">
        <p className="tabular text-md text-ink-600">
          {provider.startingPrice != null ? (
            <>
              {t('providerCard.from')}{' '}
              <span className="font-semibold text-ink-950">
                {formatMoney(provider.startingPrice, provider.currency || 'RWF', { maximumFractionDigits: 0 })}
              </span>
            </>
          ) : (
            t('pricing.discuss')
          )}
        </p>
        {compare && (
          <button
            type="button"
            onClick={() => compare.toggle(provider.id, name)}
            disabled={!selected && compare.isFull}
            aria-pressed={selected}
            aria-label={selected ? t('providerCard.removeAria', { name }) : t('providerCard.addAria', { name })}
            className={`btn-ghost relative z-10 -mr-2 !px-2 ${selected ? '!text-brand-700' : ''}`}
          >
            {selected ? <Check className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
            {tr('Compare')}
          </button>
        )}
      </div>
    </article>
  );
}
