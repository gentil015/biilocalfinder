'use client';

import { useI18n } from '@/components/locale-provider';
import { useEffect, useRef } from 'react';
import Link from '@/components/link';
import { usePathname } from 'next/navigation';


const TABS = [
  { href: '/provider/profile', label: 'Profile' },
  { href: '/provider/experience', label: 'Experience' },
  { href: '/provider/education', label: 'Education' },
  { href: '/provider/verification', label: 'Verification' },
  { href: '/provider/analytics', label: 'Results' },
];

/** The parts of a provider's own page. Scrolls sideways on a small phone. */
export function ProviderProfileNav({ className = '' }: { className?: string }) {
  const { translateMessage: tr } = useI18n();
  const pathname = usePathname();
  const nav = useRef<HTMLElement>(null);

  // Keep the open section in view when the row is wider than the phone.
  useEffect(() => {
    const row = nav.current;
    const open = row?.querySelector<HTMLElement>('[aria-current]');
    if (row && open) row.scrollLeft = open.offsetLeft - (row.clientWidth - open.clientWidth) / 2;
  }, [pathname]);

  return (
    <nav ref={nav} aria-label={tr('Professional profile sections')} className={`tabs relative ${className}`}>
      {TABS.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={pathname === tab.href || pathname.startsWith(`${tab.href}/`) ? 'page' : undefined}
          className="tab"
        >
          {tr(tab.label)}
        </Link>
      ))}
    </nav>
  );
}
