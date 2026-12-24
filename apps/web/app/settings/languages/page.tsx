'use client';

import { useState } from 'react';

import { ApiError } from '@/lib/api';
import { useI18n } from '@/components/locale-provider';
import { LOCALES, type LocaleCode } from '@/lib/locales';
import { PageHeader } from '@/components/ui/page';

export default function LanguageSettingsPage() {
  const { t, locale, setLocale, formats } = useI18n();
  const [saving, setSaving] = useState<LocaleCode | null>(null);
  const [saved, setSaved] = useState<LocaleCode | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function choose(code: LocaleCode) {
    if (code === locale || saving) return;
    setSaving(code);
    setSaved(null);
    setError(null);
    try {
      await setLocale(code);
      setSaved(code);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('languages.error'));
    } finally {
      setSaving(null);
    }
  }

  // Announced, not just shown: the radio switch itself is silent, so this slot
  // is the only signal that a save landed. Errors are excluded — they get their
  // own role="alert" block above, and repeating them here reads as a
  // contradiction next to the list.
  const status = saving ? t('languages.saving') : saved ? t('languages.saved') : null;

  return (
    <main className="page-narrow py-6 md:py-10">
      <PageHeader back={{ href: '/account', label: 'Account' }}
        title={t('languages.title')}
        description={t('languages.description')}
      />

      {error && (
        <div className="alert alert-error mb-4" role="alert">
          {error}
        </div>
      )}

      {/* A plain list: every language is readable by the person who needs it. */}
      <fieldset className="surface-card divide-y divide-ink-200 overflow-hidden">
        <legend className="sr-only">{t('languages.selectedLabel')}</legend>
        {LOCALES.map((option) => {
          const active = option.code === locale;
          return (
            <label
              key={option.code}
              className={`flex min-h-16 cursor-pointer items-center gap-4 px-5 py-3 ${active ? 'bg-brand-50' : 'hover:bg-ink-50'} ${saving === option.code ? 'opacity-60' : ''}`}
            >
              <input
                type="radio"
                name="app-language"
                value={option.code}
                checked={active}
                disabled={!!saving}
                onChange={() => void choose(option.code)}
                aria-label={t('languages.useLanguage', { name: option.nativeName })}
              />
              <span className="min-w-0 flex-1" lang={option.code}>
                <span className="block font-semibold text-ink-950">{option.nativeName}</span>
                {option.englishName !== option.nativeName && <span className="block text-sm text-ink-600">{option.englishName}</span>}
              </span>
            </label>
          );
        })}
      </fieldset>
      <p className="mt-3 text-md text-ink-700" role="status">{status}</p>
      <p className="body-text mt-3">{t('languages.regionNote')}</p>
    </main>
  );
}

