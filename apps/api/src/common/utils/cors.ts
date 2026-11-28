export function isAllowedOrigin(origin?: string | null): boolean {
  if (!origin) return true;
  const configured = process.env.CORS_ORIGIN?.split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  if (configured?.includes(origin)) return true;
  if (process.env.NODE_ENV !== 'production') return true;
  return process.env.ALLOW_VERCEL_PREVIEWS === 'true' && origin.endsWith('.vercel.app');
}
