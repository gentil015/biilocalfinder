// Catalogue data changes only when an admin edits it. A short lifetime keeps
// edits visible within a minute; admin screens request it with `no-store`.
// Only for responses that are identical for every visitor.
export const PUBLIC_CATALOGUE_CACHE = 'public, max-age=60, stale-while-revalidate=300';
