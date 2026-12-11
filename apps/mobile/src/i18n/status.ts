import { useI18n, type TranslationKey } from '@/src/i18n';
import { humanize } from '@/src/utils/format';

const REQUEST_KEYS: Record<string, TranslationKey> = {
  OPEN: 'status.request.open',
  QUOTED: 'status.request.quoted',
  NEGOTIATING: 'status.request.negotiating',
  ACCEPTED: 'status.request.accepted',
  BOOKED: 'status.request.booked',
  CANCELLED: 'status.request.cancelled',
  EXPIRED: 'status.request.expired',
};

const QUOTE_KEYS: Record<string, TranslationKey> = {
  PENDING: 'status.quote.pending',
  ACCEPTED: 'status.quote.accepted',
  REJECTED: 'status.quote.rejected',
  EXPIRED: 'status.quote.expired',
  CANCELLED: 'status.quote.cancelled',
};

const BOOKING_KEYS: Record<string, TranslationKey> = {
  REQUESTED: 'status.booking.requested',
  QUOTED: 'status.booking.quoted',
  NEGOTIATING: 'status.booking.negotiating',
  ACCEPTED: 'status.booking.accepted',
  CONFIRMED: 'status.booking.confirmed',
  IN_PROGRESS: 'status.booking.inProgress',
  COMPLETED: 'status.booking.completed',
  CANCELLED: 'status.booking.cancelled',
};

const VERIFICATION_KEYS: Record<string, TranslationKey> = {
  UNVERIFIED: 'status.verification.unverified',
  PENDING: 'status.verification.pending',
  VERIFIED: 'status.verification.verified',
  REJECTED: 'status.verification.rejected',
  SUSPENDED: 'status.verification.suspended',
  EXPIRED: 'status.verification.expired',
};

/** Localized replacements for the shared enum labels in `utils/format`. */
export function useStatusLabels() {
  const { t } = useI18n();
  const label = (keys: Record<string, TranslationKey>) => (status: string) => {
    const key = keys[status];
    return key ? t(key) : humanize(status);
  };
  return {
    request: label(REQUEST_KEYS),
    quote: label(QUOTE_KEYS),
    booking: label(BOOKING_KEYS),
    verification: label(VERIFICATION_KEYS),
  };
}
