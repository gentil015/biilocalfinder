'use client';

import { useI18n } from '@/components/locale-provider';

export type PriceType = 'FIXED' | 'STARTING_FROM' | 'HOURLY' | 'PER_DAY' | 'CUSTOM_QUOTE';

const PRICE_TYPES: { value: PriceType; label: string }[] = [
  { value: 'FIXED', label: 'Fixed price' },
  { value: 'STARTING_FROM', label: 'Starting price' },
  { value: 'HOURLY', label: 'Per hour' },
  { value: 'PER_DAY', label: 'Per day' },
  { value: 'CUSTOM_QUOTE', label: 'Agree with the client' },
];

/** The ways to charge that have an amount. */
export const AMOUNT_TYPES = PRICE_TYPES.filter(({ value }) => value !== 'CUSTOM_QUOTE');

export const needsAmount = (type: PriceType) => type !== 'CUSTOM_QUOTE';

/** How a provider charges and how much. Used when adding and editing a service. */
export function PriceFields({
  type,
  amount,
  currency = 'RWF',
  onType,
  onAmount,
}: {
  type: PriceType;
  amount: string;
  currency?: string;
  onType: (type: PriceType) => void;
  onAmount: (amount: string) => void;
}) {
  const { translateMessage: tr } = useI18n();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="block text-sm font-semibold text-ink-900">
        <span className="mb-1.5 block">{tr('How do you charge?')}</span>
        <select value={type} onChange={(event) => onType(event.target.value as PriceType)}>
          {PRICE_TYPES.map((option) => (
            <option key={option.value} value={option.value}>{tr(option.label)}</option>
          ))}
        </select>
      </label>
      {needsAmount(type) && (
        <label className="block text-sm font-semibold text-ink-900">
          <span className="mb-1.5 block">{tr('Price')} ({currency})</span>
          <input
            id="service-price"
            type="number"
            inputMode="numeric"
            min={1}
            value={amount}
            onChange={(event) => onAmount(event.target.value)}
          />
        </label>
      )}
    </div>
  );
}
