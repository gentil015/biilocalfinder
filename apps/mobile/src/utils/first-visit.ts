const DAY = 86_400_000;
const KIGALI = 2 * 3_600_000;

/** A first day and hour to start with: like the last job, from tomorrow on. */
export function firstVisit(last?: string | null, now = Date.now()): { day: string; time: string } {
  // Only a day was agreed when the time is midnight UTC.
  const timed = !!last && new Date(last).getTime() % DAY !== 0;
  let at = (last ? new Date(last).getTime() : now) + KIGALI;
  const tomorrow = new Date(now + KIGALI + DAY).toISOString().slice(0, 10);
  while (new Date(at).toISOString().slice(0, 10) < tomorrow) at += 7 * DAY;
  const [day, time] = new Date(at).toISOString().split('T') as [string, string];
  return { day, time: timed ? time.slice(0, 5) : '09:00' };
}

/** The hour in Rwanda, wherever the phone is. */
export const visitTime = (day: string, time: string) => new Date(`${day}T${time}:00+02:00`).toISOString();
