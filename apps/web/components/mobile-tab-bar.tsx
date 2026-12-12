'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarCheck, Compass, Home, MessageCircle, Sparkles, UserRound } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { useI18n } from '@/components/locale-provider';

const TABS = [
  { id: 'home', label: 'Home', href: '/', icon: Home },
  { id: 'explore', label: 'Explore', href: '/search', icon: Compass },
  { id: 'assistant', label: 'AI', href: '/assistant', icon: Sparkles },
  { id: 'bookings', label: 'Bookings', href: '/bookings', icon: CalendarCheck },
  { id: 'messages', label: 'Messages', href: '/messages', icon: MessageCircle },
  { id: 'profile', label: 'Profile', href: '/login', authHref: '/account', icon: UserRound },
];

export function MobileTabBar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { translateMessage } = useI18n();

  return (
    <nav
      aria-label={translateMessage('Primary navigation')}
      className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-lg md:hidden"
    >
      <div className="flex items-stretch gap-0.5 rounded-[28px] border border-ink-200/70 bg-surface/96 p-1.5 shadow-[0_16px_40px_-16px_rgba(15,61,46,0.30)] backdrop-blur-xl">
        {TABS.map((tab) => {
          const href = tab.authHref && user ? tab.authHref : tab.href;
          const active =
            href === '/'
              ? pathname === '/'
              : pathname === href || pathname.startsWith(`${href}/`) || (tab.id === 'explore' && pathname.startsWith('/categories'));
          const Icon = tab.icon;

          return (
            <Link
              key={tab.id}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[22px] px-1 py-2.5 text-[10px] font-bold transition-all duration-200 ${
                active ? 'bg-brand-50 text-brand-700' : 'text-ink-400 hover:text-ink-800 active:scale-[0.98]'
              }`}
            >
              <Icon className="h-[20px] w-[20px]" strokeWidth={active ? 2.2 : 1.8} aria-hidden="true" />
              <span className="truncate">{translateMessage(tab.label)}</span>
              {active && <span className="absolute bottom-1.5 h-1 w-1 rounded-full bg-brand-700" aria-hidden="true" />}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
