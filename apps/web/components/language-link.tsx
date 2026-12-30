'use client';

import Link from '@/components/link';
import { usePathname } from 'next/navigation';
import { useI18n } from '@/components/locale-provider';
import { kinyarwandaPath, plainPath } from '@/lib/page-language';

/** This page in the other language, on the pages that have an address for both. */
export function LanguageLink({ className }: { className?: string }) {
  const path = plainPath(usePathname());
  const { locale, setLocale } = useI18n();
  const kinyarwanda = kinyarwandaPath(path);
  if (!kinyarwanda) return null;
  const other = locale === 'rw' ? ({ code: 'en', name: 'English', href: path } as const) : ({ code: 'rw', name: 'Kinyarwanda', href: kinyarwanda } as const);
  return (
    <Link
      href={other.href}
      hrefLang={other.code}
      lang={other.code}
      // Kept on this device even when the account could not be told.
      onClick={() => void setLocale(other.code).catch(() => undefined)}
      className={className}
    >
      {other.name}
    </Link>
  );
}
