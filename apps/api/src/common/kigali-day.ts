import { kigaliDay } from '../business/kigali-time';

const DAY = 24 * 60 * 60_000;

/** Today in Rwanda, as 2027-01-13. */
export const kigaliToday = () => kigaliDay(new Date());

/** After a day, "now" is no longer now. */
export const isNow = (request: { urgent: boolean; createdAt: Date }, now = Date.now()) =>
  request.urgent && now - request.createdAt.getTime() < DAY;

/** Offers carry a day without a time, stored as midnight UTC. Nobody plans a job for 02:00 in Kigali. */
export const hasTime = (date: Date | null): boolean => !!date && date.getTime() % DAY !== 0;
