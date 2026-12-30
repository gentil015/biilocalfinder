import type { RegularEvery } from '@prisma/client';

const DAY = 24 * 60 * 60_000;
const DAYS: Partial<Record<RegularEvery, number>> = { WEEK: 7, TWO_WEEKS: 14 };

/** Visit number `n`, at the same hour. The 31st becomes the last day of a shorter month, and comes back. */
export function visitAt(startAt: Date, every: RegularEvery, n: number): Date {
  const days = DAYS[every];
  // Rwanda has no summer time, so a day is always 24 hours.
  if (days) return new Date(startAt.getTime() + n * days * DAY);
  // The day as people in Rwanda see it: 00:30 there is still the day before in UTC.
  const local = new Date(startAt.getTime() + 2 * 60 * 60_000);
  const first = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + n, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const day = Math.min(local.getUTCDate(), last);
  const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  return new Date(first.getTime() + (day - 1) * DAY + (local.getTime() - midnight) - 2 * 60 * 60_000);
}

/** The first visit later than `after`. */
export function visitAfter(startAt: Date, every: RegularEvery, after: Date): Date {
  let n = 0;
  while (visitAt(startAt, every, n) <= after) n++;
  return visitAt(startAt, every, n);
}
