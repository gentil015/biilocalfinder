/** "I need someone now" is true for one day. The server uses the same rule. */
export const needsNow = (request: { urgent?: boolean; createdAt?: string }) =>
  Boolean(request.urgent && request.createdAt && Date.now() - new Date(request.createdAt).getTime() < 24 * 60 * 60_000);

/** The provider can tell the client only close to the job: a job next week needs no "on my way". */
export const travelDay = (scheduledAt?: string | null) =>
  !scheduledAt || new Date(scheduledAt).getTime() - Date.now() < 24 * 60 * 60_000;

export const MINUTES = [10, 20, 30, 45, 60];

/** An offer carries a day without a time, stored as midnight UTC. Nobody comes at 02:00 in Kigali. */
export const hasTime = (at?: string | null) => Boolean(at) && new Date(at!).getTime() % (24 * 60 * 60_000) !== 0;

type FormatDate = (at: string, options: Intl.DateTimeFormatOptions) => string;

/** The agreed day, with an hour only when one is known: from the booking, or as the client asked. */
export function bookedDay(
  format: FormatDate,
  at?: string | null,
  asked?: { preferredDate?: string | null; preferredTime?: string | null } | null,
): { text: string; timed: boolean } | undefined {
  if (!at) return undefined;
  if (hasTime(at)) return { text: format(at, { dateStyle: 'full', timeStyle: 'short' }), timed: true };
  const day = format(at, { weekday: 'long', day: 'numeric', month: 'long' });
  const time = asked?.preferredDate?.slice(0, 10) === at.slice(0, 10) ? asked.preferredTime : undefined;
  return { text: time ? `${day}, ${time}` : day, timed: Boolean(time) };
}
