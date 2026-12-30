import { kigaliDay } from '../business/kigali-time';

const DAY = 24 * 60 * 60_000;

/** Today in Rwanda, as 2027-01-13. */
export const kigaliToday = () => kigaliDay(new Date());

/** After a day, "now" is no longer now. */
export const isNow = (request: { urgent: boolean; createdAt: Date }, now = Date.now()) =>
  request.urgent && now - request.createdAt.getTime() < DAY;
