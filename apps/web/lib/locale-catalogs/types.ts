import type { MessageKey } from '@/lib/locales';

/** One language's data. Each lives in its own module so it is only downloaded when used. */
export interface LocaleCatalog {
  /** Keyed UI messages. Anything missing falls back to English. */
  messages: Partial<Record<MessageKey, string>>;
  /** Copy looked up by its English source text rather than by key. */
  copy: Record<string, string>;
  /** Server-composed sentences, matched by pattern. Null when unmatched. */
  translateDynamic?: (message: string) => string | null;
}
