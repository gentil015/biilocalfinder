import { BookingStatus, PromiseReason } from '@prisma/client';

const DAY = 24 * 60 * 60 * 1000;
/** How long after the day of the job, or its end, a client can ask. The website says the same number. */
export const PROMISE_DAYS = 7;

export interface PromiseBooking {
  status: BookingStatus;
  scheduledAt: Date | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
  /** Not booked here before the work, so we promised nothing. */
  confirmedLater?: boolean;
  serviceRequest: { preferredDate: Date | null };
}

/** What a client can ask the promise for today. */
export function promiseReasons(booking: PromiseBooking, now = new Date()): PromiseReason[] {
  if (booking.confirmedLater) return [];
  const recent = (day: Date | null) => !day || now.getTime() - day.getTime() <= PROMISE_DAYS * DAY;
  const day = booking.scheduledAt ?? booking.serviceRequest.preferredDate;
  switch (booking.status) {
    case 'ACCEPTED':
    case 'CONFIRMED':
      return (!day || day <= now) && recent(day) ? ['NO_SHOW'] : [];
    case 'IN_PROGRESS':
      return ['NO_SHOW', 'BAD_WORK'];
    // The provider is the one who says that a job is finished, so it can be wrong.
    case 'COMPLETED':
      return recent(booking.completedAt) ? ['BAD_WORK', 'NO_SHOW'] : [];
    case 'CANCELLED':
      return recent(booking.cancelledAt) ? ['CANCELLED'] : [];
    default:
      return [];
  }
}
