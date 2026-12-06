const PRODUCTION_WEB_URL = 'https://biilocalfinder.com';
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '0.0.0.0', '[::1]']);

export function emailWebBaseUrl(): string {
  const configured = process.env.WEB_URL?.trim();
  if (!configured) return PRODUCTION_WEB_URL;

  try {
    const url = new URL(configured);
    const hostname = url.hostname.toLowerCase();
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      LOCAL_HOSTS.has(hostname) ||
      hostname.endsWith('.localhost')
    ) {
      return PRODUCTION_WEB_URL;
    }
    return configured.replace(/\/+$/, '');
  } catch {
    return PRODUCTION_WEB_URL;
  }
}