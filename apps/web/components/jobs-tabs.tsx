'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useI18n } from '@/components/locale-provider';

/** Requests and bookings are two stages of the same job, so they share a page. */
export function JobsTabs() {
  const pathname = usePathname();
  const { translateMessage: tr } = useI18n();
  return (
    <nav aria-label={tr('My jobs')} className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-ink-100 p-1 sm:max-w-sm">
      {[
        { href: '/requests', label: 'Requests' },
        { href: '/bookings', label: 'Bookings' },
      ].map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={pathname === tab.href ? 'page' : undefined}
          className={`flex min-h-11 items-center justify-center rounded-lg text-sm font-semibold transition ${
            pathname === tab.href ? 'bg-surface text-ink-950 shadow-xs' : 'text-ink-600 hover:text-ink-950'
          }`}
        >
          {tr(tab.label)}
        </Link>
      ))}
    </nav>
  );
}
