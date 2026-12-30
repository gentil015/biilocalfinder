'use client';

import Link from '@/components/link';
import { usePathname } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { useI18n } from '@/components/locale-provider';

/** Requests and bookings are two stages of the same job, so they share a page. */
export function JobsTabs() {
  const pathname = usePathname();
  const { translateMessage: tr } = useI18n();
  return (
    <nav aria-label={tr('My jobs')} className="tabs mb-5">
      {[
        { href: '/requests', label: 'Requests' },
        { href: '/bookings', label: 'Bookings' },
      ].map((tab) => (
        <Link key={tab.href} href={tab.href} aria-current={pathname === tab.href ? 'page' : undefined} className="tab">
          {tr(tab.label)}
        </Link>
      ))}
    </nav>
  );
}

/** A job in a list: its name, where it stands, and one fact worth comparing. */
export function JobRow({
  href,
  title,
  state,
  waiting = false,
  detail,
  aside,
}: {
  href: string;
  title: string;
  state: string;
  /** The person reading has something to do. */
  waiting?: boolean;
  detail?: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <li>
      <Link href={href} className="flex min-h-[76px] items-center gap-3 px-4 py-4 hover:bg-ink-50 sm:gap-5 sm:px-5">
        <span className="min-w-0 flex-1">
          <span className="card-title line-clamp-2">{title}</span>
          <span className={`mt-1 flex items-center gap-2 text-md ${waiting ? 'font-semibold text-ink-950' : 'text-ink-700'}`}>
            {waiting && <span className="h-2.5 w-2.5 shrink-0 rotate-45 bg-sun" aria-hidden="true" />}
            {state}
          </span>
          {detail && <span className="mt-0.5 block text-sm text-ink-600">{detail}</span>}
        </span>
        {aside && <span className="tabular shrink-0 text-right text-md font-semibold text-ink-950">{aside}</span>}
        <ChevronRight className="h-5 w-5 shrink-0 text-ink-400" aria-hidden="true" />
      </Link>
    </li>
  );
}
