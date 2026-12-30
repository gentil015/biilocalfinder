/** "I need someone now" is true for one day. The server uses the same rule. */
export const needsNow = (request: { urgent?: boolean; createdAt?: string }) =>
  Boolean(request.urgent && request.createdAt && Date.now() - new Date(request.createdAt).getTime() < 24 * 60 * 60_000);

/** The provider can tell the client only close to the job: a job next week needs no "on my way". */
export const travelDay = (scheduledAt?: string | null) =>
  !scheduledAt || new Date(scheduledAt).getTime() - Date.now() < 24 * 60 * 60_000;

export const MINUTES = [10, 20, 30, 45, 60];
