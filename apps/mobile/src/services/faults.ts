import { Platform } from 'react-native';
import { API_URL } from '@/src/constants/config';

/** Only a weak connection, or an answer the screen already explains. */
const NOISE = /Network request failed|AbortError|aborted|ApiError|timed out/i;
const MAX_PER_START = 5;
const sent = new Set<string>();
let page = '/';

export const faultPage = (pathname: string) => {
  page = pathname;
};

/** Tells us that something broke. The server takes out emails, numbers and ids. */
export function reportFault(error: unknown): void {
  const { name, message, stack } = (error ?? {}) as Partial<Error>;
  const words = message ? `${name ?? 'Error'}: ${message}` : String(error);
  if (NOISE.test(words) || sent.has(words) || sent.size >= MAX_PER_START) return;
  sent.add(words);
  if (__DEV__) return;
  void fetch(`${API_URL}/api/faults`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      source: 'APP',
      message: words.slice(0, 1000),
      page: page.slice(0, 500),
      stack: stack?.slice(0, 8000),
      device: `${Platform.OS} ${Platform.Version}`.slice(0, 200),
    }),
  }).catch(() => undefined);
}

type Handler = (error: unknown, isFatal?: boolean) => void;
interface ErrorUtilsLike {
  getGlobalHandler: () => Handler;
  setGlobalHandler: (handler: Handler) => void;
}

/** Faults outside a screen. React Native still does what it always does after. */
export function watchFaults(): void {
  const utils = (globalThis as { ErrorUtils?: ErrorUtilsLike }).ErrorUtils;
  if (!utils) return;
  const before = utils.getGlobalHandler();
  utils.setGlobalHandler((error, isFatal) => {
    reportFault(error);
    before?.(error, isFatal);
  });
}
