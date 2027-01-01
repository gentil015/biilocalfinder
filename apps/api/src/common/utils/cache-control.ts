import type { Response } from 'express';

// Catalogue data changes only when an admin edits it. A short lifetime keeps
// edits visible within a minute; admin screens request it with `no-store`.
// Only for responses that are identical for every visitor.
export const PUBLIC_CATALOGUE_CACHE = 'public, max-age=60, stale-while-revalidate=300';

/**
 * Lets the CDN answer for a minute, and a minute longer while it asks us for a
 * new answer. Browsers still ask each time. The CDN ignores who is signed in:
 * only for answers without anything about the visitor. Call it after the work
 * is done, so that an error is never kept.
 */
export function keepOnCdn(res: Response) {
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=60');
}
