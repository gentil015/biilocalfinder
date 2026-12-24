'use client';

import { useI18n } from '@/components/locale-provider';

export interface AvailabilitySummary {
  paused: boolean;
  availableToday: boolean;
  availableTomorrow: boolean;
  nextAvailableDate: string | null;
  nextAvailableLabel: string;
}

export function AvailabilityBadge({ availability }: { availability?: AvailabilitySummary | null }) {
  const { t, translateMessage: tr, formats } = useI18n();
  if (!availability) return null;
  const closed = availability.paused || !availability.nextAvailableDate;
  const text = closed
    ? t('availability.notAvailable')
    : availability.availableToday
      ? t('availability.today')
      : availability.availableTomorrow
        ? t('availability.tomorrow')
        : `${tr('Next available')}: ${formats.date(availability.nextAvailableDate!)}`;
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm ${closed ? 'text-ink-500' : 'font-medium text-success-700'}`}>
      <span className={`h-2 w-2 shrink-0 rounded-full ${closed ? 'bg-ink-300' : 'bg-success-500'}`} aria-hidden="true" />
      {text}
    </span>
  );
}
