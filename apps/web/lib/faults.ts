import { API_URL } from './api';

// Not our code, or only a weak connection.
const NOISE = /^Script error|ResizeObserver|AbortError|Failed to fetch|NetworkError|Load failed|ChunkLoadError|Loading (CSS )?chunk|-extension:\/\//i;
const MAX_PER_VISIT = 5;
const sent = new Set<string>();

/** Tells us that a page broke. The server takes out emails, numbers and ids. */
export function reportFault(error: unknown) {
  if (typeof window === 'undefined') return;
  const { name, message, stack, digest } = (error ?? {}) as Partial<Error> & { digest?: string };
  const words = message ? `${name ?? 'Error'}: ${message}${digest ? ` (${digest})` : ''}` : String(error);
  if (NOISE.test(`${words}\n${stack ?? ''}`) || sent.has(words) || sent.size >= MAX_PER_VISIT) return;
  sent.add(words);
  if (process.env.NODE_ENV !== 'production') return;
  void fetch(`${API_URL}/api/faults`, {
    method: 'POST',
    keepalive: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      source: 'WEB',
      message: words.slice(0, 1000),
      page: window.location.pathname.slice(0, 500),
      stack: stack?.slice(0, 8000),
      device: navigator.userAgent.slice(0, 200),
    }),
  }).catch(() => undefined);
}
