/**
 * What people usually arrange for an event, the most important first. The app
 * has the words; this file knows which category can help. A thing without a
 * category still belongs on the list, and the app says that nobody here offers it.
 */
export const THINGS = {
  venue: null,
  photography: 'events-photography',
  catering: 'events-catering',
  decoration: 'events-decoration',
  mc: 'events-mc-entertainment',
  dj: 'events-dj',
  planner: 'events-event-planning',
  car: 'transport-drivers',
  cake: 'events-catering',
  clothes: 'beauty-tailoring-and-clothes',
  invitations: null,
  cleaning: 'home-services-cleaning',
} as const satisfies Record<string, string | null>;
export type Thing = keyof typeof THINGS;

export const EVENT_KINDS = {
  WEDDING: ['venue', 'photography', 'catering', 'decoration', 'mc', 'dj', 'car', 'cake', 'clothes', 'planner'],
  // Gusaba no gukwa.
  INTRODUCTION: ['venue', 'photography', 'catering', 'decoration', 'mc', 'car', 'clothes'],
  BIRTHDAY: ['cake', 'catering', 'decoration', 'photography', 'dj'],
  GRADUATION: ['venue', 'catering', 'photography', 'decoration', 'dj'],
  MEETING: ['venue', 'catering', 'photography', 'mc', 'planner'],
  OTHER: ['venue', 'catering', 'photography', 'decoration', 'dj', 'cleaning'],
} as const satisfies Record<string, readonly Thing[]>;
export type EventKind = keyof typeof EVENT_KINDS;

/** A category can hold more than the thing asked for: a band is not an MC, a buffet is not a cake. */
export const ONLY: Partial<Record<Thing, RegExp>> = { mc: /\bMC\b/, cake: /\bcakes?\b/i, car: /car with a driver/i, clothes: /clothes hire|dress|suit|mushanana/i };

/** The words in a service's name that fit an event, such as "Wedding DJ". */
const FITS: Record<EventKind, RegExp> = {
  WEDDING: /wedding/i,
  INTRODUCTION: /wedding/i,
  BIRTHDAY: /birthday|party/i,
  GRADUATION: /party|event/i,
  MEETING: /corporate|conference/i,
  OTHER: /party|event/i,
};

/** The service to ask for first: made for this event, else for events, else any. */
export function bestService<T extends { name: string }>(kind: string, services: T[]): T | undefined {
  const fits = FITS[kind as EventKind] ?? FITS.OTHER;
  return services.find(({ name }) => fits.test(name)) ?? services.find(({ name }) => /event/i.test(name)) ?? services[0];
}
