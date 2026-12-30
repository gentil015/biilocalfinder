import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { formatRwDate } from './rw-dates';
import { NativeModules } from 'react-native';
import { usersApi } from '@/src/services/api/endpoints/users';
import { setFormattingLocale } from '@/src/utils/format';
import { cacheStore } from '@/src/services/storage/token-store';
import { useAuthStore } from '@/src/stores/auth.store';
import {
  DEFAULT_LOCALE,
  dictionaries,
  en,
  localeMeta,
  normalizeLocale,
  type AppLocale,
  type TranslationKey,
} from './messages';

import { serviceNameIn } from './service-names';
import { formatServiceTitle } from '@/src/utils/format';

export {
  APP_LOCALES,
  DEFAULT_LOCALE,
  isAppLocale,
  localeMeta,
  normalizeLocale,
} from './messages';
export type { AppLocale, TranslationKey } from './messages';

const LOCALE_KEY = 'locale';
const LOCALE_CHOSEN_KEY = 'localeChosen';

/**
 * Pick a starting language on first install without any native dependency.
 * Intl gives the app's resolved locale; the React Native bridges expose the
 * device setting on Android and iOS respectively. Every candidate is reduced
 * to its base tag (`fr-CA` → `fr`), and anything unsupported is ignored.
 */
function detectDeviceLocale(): AppLocale | null {
  const candidates: string[] = [];
  try {
    candidates.push(Intl.DateTimeFormat().resolvedOptions().locale);
  } catch {
    // Older engines may not expose Intl; the bridges below still work.
  }
  try {
    const identifier = NativeModules.I18nManager?.localeIdentifier;
    if (typeof identifier === 'string') candidates.push(identifier);
  } catch {
    // Ignore a missing bridge.
  }
  try {
    const settings = NativeModules.SettingsManager?.settings;
    const apple = settings?.AppleLanguages ?? settings?.AppleLocale;
    if (Array.isArray(apple)) candidates.push(...apple.map(String));
    else if (typeof apple === 'string') candidates.push(apple);
  } catch {
    // Ignore a missing bridge.
  }
  for (const candidate of candidates) {
    const match = normalizeLocale(candidate);
    if (match) return match;
  }
  return null;
}

function interpolate(template: string, values?: Record<string, string | number>) {
  if (!values) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

interface I18nValue {
  locale: AppLocale;
  /** Native name of the active language, for selector rows. */
  localeName: string;
  /** False until the saved/detected language has been read from disk. */
  hydrated: boolean;
  t: (key: TranslationKey, values?: Record<string, string | number>) => string;
  /** A trade or service in the reader's language; a name people wrote themselves stays as it is. */
  workName: (name?: string | null) => string;
  /** The same, written as a title. */
  workTitle: (name?: string | null) => string;
  date: (value: string | number | Date, options?: Intl.DateTimeFormatOptions) => string;
  number: (value: number, options?: Intl.NumberFormatOptions) => string;
  /**
   * Change language on this device and, when signed in, on the account.
   * Returns whether the account update reached the server; the local change
   * always applies so language switching keeps working offline.
   */
  setLocale: (code: AppLocale) => Promise<{ synced: boolean }>;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const accountLocale = useAuthStore((state) => state.user?.locale);
  const accountId = useAuthStore((state) => state.user?.id);
  const [locale, setLocaleState] = useState<AppLocale>(DEFAULT_LOCALE);
  const [hydrated, setHydrated] = useState(false);
  const chosenRef = useRef(false);

  // Saved preference → device language → English. The detected value is saved
  // too, so a later launch does not flip languages when the device changes.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [stored, chosen] = await Promise.all([
        cacheStore.get<string>(LOCALE_KEY),
        cacheStore.get<boolean>(LOCALE_CHOSEN_KEY),
      ]);
      if (cancelled) return;
      chosenRef.current = Boolean(chosen);
      const initial = normalizeLocale(stored) ?? detectDeviceLocale() ?? DEFAULT_LOCALE;
      setLocaleState(initial);
      if (!stored) await cacheStore.set(LOCALE_KEY, initial);
      if (!cancelled) setHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // The account value is durable and shared with web. An explicit account
  // language wins; if the account is still on the default and this device has
  // an explicit choice, push the device choice instead of discarding it.
  useEffect(() => {
    if (!hydrated || !accountLocale) return;
    const resolved = normalizeLocale(accountLocale) ?? DEFAULT_LOCALE;
    if (resolved !== DEFAULT_LOCALE || !chosenRef.current) {
      setLocaleState(resolved);
      chosenRef.current = true;
      void cacheStore.set(LOCALE_KEY, resolved);
      void cacheStore.set(LOCALE_CHOSEN_KEY, true);
      return;
    }
    let cancelled = false;
    void (async () => {
      const stored = normalizeLocale(await cacheStore.get<string>(LOCALE_KEY));
      if (cancelled || !stored || stored === DEFAULT_LOCALE) return;
      try {
        await usersApi.updateLocale(stored);
      } catch {
        // Offline or a transient failure: the local choice stays and the next
        // launch retries the account sync.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [accountId, accountLocale, hydrated]);

  const setLocale = useCallback(async (code: AppLocale): Promise<{ synced: boolean }> => {
    const next = normalizeLocale(code) ?? DEFAULT_LOCALE;
    chosenRef.current = true;
    setLocaleState(next);
    await Promise.all([
      cacheStore.set(LOCALE_KEY, next),
      cacheStore.set(LOCALE_CHOSEN_KEY, true),
    ]);
    if (useAuthStore.getState().status !== 'authenticated') return { synced: false };
    try {
      await usersApi.updateLocale(next);
      await useAuthStore.getState().refreshUser();
      return { synced: true };
    } catch {
      // Keep the language on this device; another device will pick it up once
      // the next successful change reaches the account.
      return { synced: false };
    }
  }, []);

  const value = useMemo<I18nValue>(() => {
    const intlLocale = localeMeta(locale).intl;
    setFormattingLocale(intlLocale);
    const safeFormatDate = (input: string | number | Date, options?: Intl.DateTimeFormatOptions) => {
      const date = new Date(input);
      if (Number.isNaN(date.getTime())) return '';
      try {
        if (locale === 'rw') return formatRwDate(date, options ?? { dateStyle: 'medium', timeStyle: 'short' });
        return new Intl.DateTimeFormat(
          intlLocale,
          options ?? { dateStyle: 'medium', timeStyle: 'short' },
        ).format(date);
      } catch {
        return new Intl.DateTimeFormat(
          'en-US',
          options ?? { dateStyle: 'medium', timeStyle: 'short' },
        ).format(date);
      }
    };
    const safeFormatNumber = (input: number, options?: Intl.NumberFormatOptions) => {
      try {
        return new Intl.NumberFormat(intlLocale, options ?? { maximumFractionDigits: 0 }).format(input);
      } catch {
        return new Intl.NumberFormat('en-US', options ?? { maximumFractionDigits: 0 }).format(input);
      }
    };
    return {
      locale,
      localeName: localeMeta(locale).nativeName,
      hydrated,
      t: (key, values) => interpolate(dictionaries[locale][key] ?? en[key] ?? key, values),
      workName: (name) => serviceNameIn(locale, name) ?? name ?? '',
      workTitle: (name) => serviceNameIn(locale, name) ?? formatServiceTitle(name),
      date: safeFormatDate,
      number: safeFormatNumber,
      setLocale,
    };
  }, [hydrated, locale, setLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const value = useContext(I18nContext);
  if (!value) throw new Error('useI18n must be used inside I18nProvider');
  return value;
}
