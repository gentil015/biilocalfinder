'use client';

import { createContext, use, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/components/auth-provider';
import { usersApi } from '@/lib/api';
import {
  DEFAULT_LOCALE,
  createFormatters,
  interpolate,
  isLoaded,
  loadLocale,
  localeMeta,
  messagesFor,
  resolveLocale,
  translateMessage as translateCatalogMessage,
  type LocaleCode,
  type MessageKey,
} from '@/lib/locales';
import { kinyarwandaPath, pageLanguage } from '@/lib/page-language';
import { detectClientCountryCode, resolveDisplayCurrency } from '@/lib/format';

/**
 * Holds the active display language and exposes `t()` for translated copy.
 *
 * Resolution order is deliberately: saved preference → browser language →
 * English. A signed-in account's `locale` column is the durable source of
 * truth, so it wins over the local copy once /users/me resolves. The local copy
 * still exists for three reasons:
 *
 * - signed-out visitors need a preference that survives a reload;
 * - the interface should switch immediately, before the update round-trip;
 * - mobile and web share the same account value, so a change on either device
 *   is picked up here through AuthProvider's refresh.
 *
 * The local copy is only pushed to the account when it was an explicit choice
 * and the account is still on the default language. That reconciles a choice
 * made before signing in without overwriting a language the account already
 * had.
 */
interface LocaleContextValue {
  locale: LocaleCode;
  dir: 'ltr' | 'rtl';
  /** Translate a key, filling any `{placeholder}` tokens. */
  t: (key: MessageKey, values?: Record<string, string | number>) => string;
  /** Resolve a source message against the existing English/Kinyarwanda catalogs. */
  translateMessage: (message: string) => string;
  /** Apply a language to this device (and to the account when signed in). */
  setLocale: (code: LocaleCode) => Promise<void>;
  formats: ReturnType<typeof createFormatters>;
  /** ISO-4217 currency code to use when displaying prices. */
  displayCurrency: string;
  /** Country code detected from browser locale/timezone (best-effort). */
  detectedCountryCode: string | null;
}

const LOCALE_STORAGE_KEY = 'bii.locale';
const LOCALE_CHOSEN_KEY = 'bii.locale.chosen';

function readStoredLocale(): LocaleCode | null {
  try {
    const value = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    return value && resolveLocale(value) === value ? (value as LocaleCode) : null;
  } catch {
    return null;
  }
}

function readStoredChoice(): boolean {
  try {
    return window.localStorage.getItem(LOCALE_CHOSEN_KEY) === '1';
  } catch {
    return false;
  }
}

function detectBrowserLocale(): LocaleCode | null {
  if (typeof navigator === 'undefined') return null;
  const candidates = [...(navigator.languages ?? []), navigator.language].filter(Boolean);
  for (const candidate of candidates) {
    const base = candidate.split(/[-_]/)[0]?.toLowerCase();
    if (base && resolveLocale(base) === base) return base as LocaleCode;
  }
  return null;
}

function persistLocale(code: LocaleCode, chosen: boolean) {
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, code);
    if (chosen) window.localStorage.setItem(LOCALE_CHOSEN_KEY, '1');
  } catch {
    // Storage can be unavailable in private browsing; the session still works.
  }
}

// One promise for each language, as `use` needs the same one on every try.
const waiting = new Map<LocaleCode, Promise<void>>();
function catalogFor(code: LocaleCode) {
  let promise = waiting.get(code);
  if (!promise) {
    // Without the catalog the page still opens, in English.
    promise = loadLocale(code).catch(() => undefined);
    waiting.set(code, promise);
  }
  return promise;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

/**
 * A page under /rw is in Kinyarwanda for everyone, already on the server, so it
 * waits for the words. Waiting happens here, apart from the state below: React
 * cannot safely pause a component halfway through its hooks.
 */
export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const pinned = pageLanguage(usePathname());
  if (pinned && !isLoaded(pinned)) use(catalogFor(pinned));
  return <LocaleState pinned={pinned}>{children}</LocaleState>;
}

function LocaleState({ pinned, children }: { pinned: LocaleCode | null; children: React.ReactNode }) {
  const { user, refresh } = useAuth();
  const [ownLocale, setLocaleState] = useState<LocaleCode>(DEFAULT_LOCALE);
  const locale = pinned ?? ownLocale;
  const [detectedCountryCode, setDetectedCountryCode] = useState<string | null>(null);
  const chosenRef = useRef(false);
  const requestedRef = useRef<LocaleCode>(DEFAULT_LOCALE);

  // Catalogs are separate downloads, so the interface switches once the new
  // one has arrived. Only the latest request wins if several overlap; when the
  // download fails the current language simply stays.
  const applyLocale = useCallback(async (code: LocaleCode) => {
    requestedRef.current = code;
    try {
      await loadLocale(code);
    } catch {
      return;
    }
    if (requestedRef.current === code) setLocaleState(code);
  }, []);

  // On first load: a choice made before, then the language of a /rw page, then
  // what this device used last, then the browser's own languages, then English. The detected language is saved so it stays stable across reloads.
  useEffect(() => {
    const stored = readStoredLocale();
    const chosen = readStoredChoice();
    chosenRef.current = chosen;
    const initial =
      (chosen ? stored : null) ?? pageLanguage(window.location.pathname) ?? stored ?? detectBrowserLocale() ?? DEFAULT_LOCALE;
    void applyLocale(initial);
    persistLocale(initial, chosen);
    setDetectedCountryCode(detectClientCountryCode());
  }, [applyLocale]);

  // Follow the account once /users/me resolves. Keyed on the string rather than
  // the user object so a background auth refresh that returns a new object with
  // an unchanged locale doesn't cause an extra render.
  const accountLocale = user?.locale;
  useEffect(() => {
    if (!accountLocale) return;
    const resolved = resolveLocale(accountLocale);
    if (resolved !== DEFAULT_LOCALE || !chosenRef.current) {
      void applyLocale(resolved);
      persistLocale(resolved, true);
      return;
    }
    // The account is still on English but this browser has an explicit choice
    // (for example a language picked before signing in). Push it once instead
    // of silently discarding the visitor's selection.
    const stored = readStoredLocale();
    if (stored && stored !== DEFAULT_LOCALE) {
      void applyLocale(stored);
      void usersApi.updateLocale(stored).then(refresh).catch(() => undefined);
    }
  }, [accountLocale, applyLocale, refresh]);

  // <html lang> is rendered by the server layout and can't know the user's
  // language, so it is corrected here on the client. This is what screen
  // readers and the browser's own hyphenation and form-validation messages use.
  useEffect(() => {
    const meta = localeMeta(locale);
    document.documentElement.lang = meta.code;
    document.documentElement.dir = meta.dir;
  }, [locale]);

  const setLocale = useCallback(
    async (code: LocaleCode) => {
      const next = resolveLocale(code);
      // Applied and saved before the request so the interface switches
      // immediately and an offline save still survives the next reload. A
      // failed account update is surfaced to the caller but does not roll the
      // device back — the preference is stored locally and retried on the next
      // explicit change.
      chosenRef.current = true;
      persistLocale(next, true);
      await applyLocale(next);
      if (!user) return;
      try {
        await usersApi.updateLocale(next);
        await refresh();
      } catch (err) {
        throw err;
      }
    },
    [applyLocale, refresh, user],
  );

  const value = useMemo<LocaleContextValue>(() => {
    const catalog = messagesFor(locale);
    const displayCurrency = resolveDisplayCurrency({
      // Prices are set and paid in RWF, so a visitor sees that. A phone set to US
      // English is not a reason to show dollars; people who want another currency
      // choose it in their account.
      preferredCurrency: user ? ((user as any).displayCurrency ?? null) : 'RWF',
      userCountryCode: (user as any)?.countryCode ?? null,
      detectedCountryCode,
      fallbackCurrency: null,
    });
    return {
      locale,
      dir: localeMeta(locale).dir,
      t: (key, values) => interpolate(catalog[key] ?? key, values),
      translateMessage: (message) => translateCatalogMessage(locale, message),
      setLocale,
      formats: createFormatters(locale),
      displayCurrency,
      detectedCountryCode,
    };
  }, [locale, setLocale, user, detectedCountryCode]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

/** Keeps links between /rw pages on /rw, so nobody (and no search engine) falls out of Kinyarwanda. */
export function useLocalPath() {
  const pinned = pageLanguage(usePathname());
  return (href: string) => (pinned && kinyarwandaPath(href)) || href;
}

export function useI18n(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error('useI18n must be used inside <LocaleProvider>');
  return ctx;
}
