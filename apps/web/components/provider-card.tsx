'use client';

import Link from 'next/link';
import { Check, Plus, Star } from 'lucide-react';
import type { ProviderSearchItem } from '@/lib/api';
import { AvailabilityBadge } from '@/components/availability-badge';
import type { CompareSelection } from '@/components/compare-tray';
import { useCurrency } from '@/components/currency-provider';
import { useI18n } from '@/components/locale-provider';
import { TradePicture } from '@/components/trade-picture';
import { Avatar } from '@/components/ui/avatar';
import { VerificationLabel } from '@/components/verification-badge';
import { formatBusinessName } from '@/lib/format';

/**
 * One provider in a list, like a thing in a shop window: the picture of their
 * trade first, then who, what they do, can I trust them, how far and when, how
 * much. The name is the link and stretches over the card, so Compare can sit
 * beside it as a real button.
 *
 * On a phone the picture stands beside the words. `tall` puts it on top there
 * too, for two in a row; `row` keeps it at the side on every screen.
 */
export function ProviderCard({
  provider,
  compare,
  shape = 'auto',
}: {
  provider: ProviderSearchItem;
  compare?: CompareSelection;
  shape?: 'auto' | 'tall' | 'row';
}) {
  const { t, translateMessage: tr } = useI18n();
  const { formatMoney } = useCurrency();
  const name = formatBusinessName(provider.businessName);
  const selected = compare?.isSelected(provider.id) ?? false;
  const services = provider.serviceNames?.length ? provider.serviceNames.join(', ') : provider.description || provider.bio;
  const look = {
    auto: { card: 'flex-row sm:flex-col', tile: 'w-28 self-stretch sm:aspect-[5/4] sm:w-full', words: 'p-3.5 sm:p-4' },
    tall: { card: 'flex-col', tile: 'aspect-square w-full sm:aspect-[5/4]', words: 'p-3 sm:p-4' },
    row: { card: 'flex-row', tile: 'w-28 self-stretch sm:w-40', words: 'p-3.5' },
  }[shape];

  return (
    <article className={`surface-card-interactive group relative flex h-full overflow-hidden ${look.card} ${selected ? '!border-brand-700 ring-1 ring-brand-700' : ''}`}>
      <div className={`relative shrink-0 ${look.tile}`}>
        <TradePicture words={[...(provider.serviceNames ?? []), provider.description, provider.bio]} className="absolute inset-0" />
        <Avatar src={provider.avatarUrl} name={name} className="absolute bottom-2 left-2 h-10 w-10 text-sm ring-2 ring-surface" />
      </div>
      <div className={`flex min-w-0 flex-1 flex-col ${look.words}`}>
        <h3 className="card-title line-clamp-2">
          <Link href={`/providers/${provider.id}`} className="after:absolute after:inset-0 after:content-['']">
            {name}
          </Link>
        </h3>
        {services && <p className="mt-0.5 line-clamp-2 text-sm text-ink-600 [text-wrap:wrap]">{services}</p>}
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
        <div className="mb-2 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-600">
          {provider.distanceKm != null && (
            <span className="tabular">{t('providerCard.distance', { distance: provider.distanceKm.toFixed(1) })}</span>
          )}
          <AvailabilityBadge availability={provider.availability} />
        </div>

        <div className="mt-auto flex min-h-11 flex-wrap items-center justify-between gap-x-3">
          <p className="tabular text-sm text-ink-600">
            {provider.startingPrice != null ? (
              <>
                {t('providerCard.from')}{' '}
                <span className="text-md font-bold text-ink-950">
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
              className={`${selected ? 'btn-primary' : 'btn-secondary'} btn-sm relative z-10`}
            >
              {selected ? <Check className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
              {tr('Compare')}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
