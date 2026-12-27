'use client';

import { usePathname } from 'next/navigation';
import { ClipboardList, Home, MessageCircle, Plus, Search, UserRound, type LucideIcon } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { useI18n, useLocalPath } from '@/components/locale-provider';
import { plainPath } from '@/lib/page-language';
import { TabLink } from '@/components/workspace-switcher';

type Tab = { href: string; label: string; icon: LucideIcon; match?: string[] };

const HOME: Tab = { href: '/', label: 'Home', icon: Home };
const SEARCH: Tab = {
  href: '/search',
  label: 'Search',
  icon: Search,
  match: ['/categories', '/providers', '/compare', '/find', '/service-offerings'],
};

const GUEST_TABS: Tab[] = [
  HOME,
  SEARCH,
  { href: '/requests/new', label: 'Ask for help', icon: Plus },
  { href: '/login', label: 'Log in', icon: UserRound },
];

const MEMBER_TABS: Tab[] = [
  HOME,
  SEARCH,
  { href: '/requests', label: 'My jobs', icon: ClipboardList, match: ['/bookings', '/disputes'] },
  { href: '/messages', label: 'Messages', icon: MessageCircle },
  { href: '/account', label: 'Account', icon: UserRound, match: ['/settings', '/notifications', '/saved', '/saved-searches'] },
];

export function MobileTabBar() {
  const pathname = plainPath(usePathname());
  const to = useLocalPath();
  const { user } = useAuth();
  const { translateMessage: tr } = useI18n();

  return (
    <nav
      aria-label={tr('Main')}
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-ink-200 bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {(user ? MEMBER_TABS : GUEST_TABS).map((tab) => (
        <TabLink
          key={tab.href}
          href={to(tab.href)}
          label={tr(tab.label)}
          icon={tab.icon}
          active={
            tab.href === '/'
              ? pathname === '/'
              : [tab.href, ...(tab.match ?? [])].some((path) => pathname === path || pathname.startsWith(`${path}/`))
          }
        />
      ))}
    </nav>
  );
}
