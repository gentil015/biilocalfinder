'use client';

import { useI18n } from '@/components/locale-provider';

export interface AvailabilitySummary {
  paused: boolean;
  availableToday: boolean;
  availableTomorrow: boolean;
  nextAvailableDate: string | null;
  nextAvailableLabel: string;
  /** False when the provider never said when they work: the client has to ask. */
  hoursShared?: boolean;
}

export function AvailabilityBadge({ availability }: { availability?: AvailabilitySummary | null }) {
  const { t, translateMessage: tr, formats } = useI18n();
  if (!availability) return null;
  const free = !availability.paused && Boolean(availability.nextAvailableDate);
  const ask = !availability.paused && availability.hoursShared === false;
  const text = !free
    ? ask
      ? tr('Ask when they are free')
      : t('availability.notAvailable')
    : availability.availableToday
      ? t('availability.today')
      : availability.availableTomorrow
        ? t('availability.tomorrow')
        : `${tr('Next available')}: ${formats.date(availability.nextAvailableDate!)}`;
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm ${free ? 'font-medium text-success-700' : 'text-ink-500'}`}>
      <span className={`h-2 w-2 shrink-0 rounded-full ${free ? 'bg-success-500' : 'bg-ink-300'}`} aria-hidden="true" />
      {text}
    </span>
  );
}
