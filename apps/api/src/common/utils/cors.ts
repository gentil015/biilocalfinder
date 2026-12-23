export function isAllowedOrigin(origin?: string | null): boolean {
  if (!origin) return true;
  const configured = process.env.CORS_ORIGIN?.split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  if (configured?.includes(origin)) return true;
  if (process.env.NODE_ENV !== 'production') return true;
  return isOwnVercelPreview(origin);
}

/**
 * Anyone can deploy to *.vercel.app, and allowed origins may send the user's
 * session cookies, so previews are only accepted for this project's own
 * prefix, e.g. VERCEL_PREVIEW_PREFIX="bii-web-" for bii-web-git-main-acme.vercel.app.
 */
function isOwnVercelPreview(origin: string): boolean {
  const prefix = process.env.VERCEL_PREVIEW_PREFIX?.trim();
  if (process.env.ALLOW_VERCEL_PREVIEWS !== 'true' || !prefix) return false;
  const host = /^https:\/\/([a-z0-9-]+)\.vercel\.app$/.exec(origin)?.[1];
  return Boolean(host?.startsWith(prefix));
}
