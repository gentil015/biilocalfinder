/** Rwanda is UTC+2 all year, with no summer time. */
const OFFSET_MS = 2 * 60 * 60 * 1000;

/** The moment the month containing `date` began in Kigali. */
export function monthStart(date: Date): Date {
  const local = new Date(date.getTime() + OFFSET_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - OFFSET_MS);
}

/** "2026-12" → [start, start of next month), or null when the text is not a month. */
export function monthRange(month: string): { from: Date; to: Date } | null {
  const match = /^(20\d{2})-(0[1-9]|1[0-2])$/.exec(month);
  if (!match) return null;
  const year = Number(match[1]);
  const index = Number(match[2]) - 1;
  return {
    from: new Date(Date.UTC(year, index, 1) - OFFSET_MS),
    to: new Date(Date.UTC(year, index + 1, 1) - OFFSET_MS),
  };
}

/** Calendar day in Kigali, as YYYY-MM-DD. */
export function kigaliDay(date: Date): string {
  return new Date(date.getTime() + OFFSET_MS).toISOString().slice(0, 10);
}
