'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { LayoutDashboard, LogOut, Menu, Plus, ShieldCheck, X } from 'lucide-react';
import { BrandMark } from '@/components/brand-mark';
import { BackButton, useCanGoBack } from '@/components/back-button';
import { useAuth, useSession } from '@/components/auth-provider';
import { useI18n } from '@/components/locale-provider';
import { NotificationBell } from '@/components/notification-bell';
import { useDialogA11y } from '@/components/ui/use-dialog-a11y';
import { ThemeSegmentedControl, ThemeToggle } from '@/components/theme-toggle';

type NavLink = { href: string; label: string; match?: string[] };

const GUEST_LINKS: NavLink[] = [
  { href: '/search', label: 'Find a provider' },
  { href: '/#how-it-works', label: 'How it works' },
  { href: '/become-a-provider', label: 'Offer your services' },
];

const MEMBER_LINKS: NavLink[] = [
  { href: '/search', label: 'Find a provider' },
  { href: '/requests', label: 'My jobs', match: ['/bookings', '/disputes'] },
  { href: '/messages', label: 'Messages' },
];

/** Only what the phone tab bar does not already offer. */
const MENU_EXTRA: NavLink[] = [
  { href: '/#how-it-works', label: 'How it works' },
  { href: '/become-a-provider', label: 'Offer your services' },
  { href: '/settings/languages', label: 'Language' },
  { href: '/assistant', label: 'Help' },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { user, loading, logout } = useAuth();
  const { isProvider, isAdmin } = useSession();
  const { translateMessage: tr } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  const canGoBack = useCanGoBack();
  const close = () => setMenuOpen(false);
  const menuRef = useDialogA11y<HTMLDivElement>(menuOpen, close);

  useEffect(() => setMenuOpen(false), [pathname]);

  const isCurrent = (link: NavLink) =>
    [link.href, ...(link.match ?? [])].some((path) => pathname === path || pathname.startsWith(`${path}/`));

  const initial = (user?.firstName?.trim().charAt(0) || user?.email.charAt(0) || '').toUpperCase();
  const home = isAdmin
    ? { href: '/admin', label: 'Admin', icon: ShieldCheck }
    : isProvider
      ? { href: '/provider/dashboard', label: 'My business', icon: LayoutDashboard }
      : null;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-ink-200/70 bg-surface/95 backdrop-blur">
        <div className="page-shell flex h-14 items-center gap-2 sm:h-16 sm:gap-3">
          {canGoBack && pathname !== '/' && (
            <BackButton variant="icon" label={tr('Go back')} className="-ml-1.5 shrink-0 md:hidden" />
          )}
          <BrandMark />

          <nav aria-label={tr('Main')} className="ml-4 hidden items-center gap-1 md:flex">
            {(user ? MEMBER_LINKS : GUEST_LINKS).map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isCurrent(link) ? 'page' : undefined}
                className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
                  isCurrent(link) ? 'bg-brand-50 text-brand-800' : 'text-ink-700 hover:bg-ink-100/70 hover:text-ink-950'
                }`}
              >
                {tr(link.label)}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            {loading ? null : user ? (
              <>
                {home ? (
                  <Link href={home.href} className="btn-secondary btn-sm">
                    <home.icon className="h-4 w-4" aria-hidden="true" />
                    <span className="max-sm:sr-only">{tr(home.label)}</span>
                  </Link>
                ) : (
                  <Link href="/requests/new" className="btn-primary btn-sm hidden md:inline-flex">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    {tr('Ask for help')}
                  </Link>
                )}
                <NotificationBell />
                <Link
                  href="/account"
                  aria-label={tr('Account')}
                  className="hidden h-9 w-9 items-center justify-center rounded-full bg-brand-700 text-sm font-bold uppercase text-white dark:text-home-night md:flex"
                >
                  {initial}
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="hidden rounded-lg px-3 py-2 text-sm font-semibold text-ink-700 hover:bg-ink-100/70 md:inline"
                >
                  {tr('Log in')}
                </Link>
                <Link href="/register" className="btn-primary btn-sm">
                  {tr('Sign up')}
                </Link>
              </>
            )}
            <div className="hidden md:block">
              <ThemeToggle />
            </div>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-expanded={menuOpen}
              aria-label={tr('Open menu')}
              className="icon-btn h-11 w-11 rounded-xl md:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label={tr('Menu')}>
          <button
            type="button"
            className="absolute inset-0 bg-home-night/50"
            aria-label={tr('Close menu')}
            onClick={close}
          />
          <div
            ref={menuRef}
            tabIndex={-1}
            className="absolute inset-x-0 bottom-0 max-h-[88dvh] overflow-y-auto rounded-t-3xl bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl outline-none"
          >
            <div className="flex items-center justify-between pl-3">
              <p className="card-title">{tr('Menu')}</p>
              <button type="button" onClick={close} className="icon-btn h-11 w-11 rounded-xl" aria-label={tr('Close menu')}>
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <nav aria-label={tr('More')} className="mt-1">
              {MENU_EXTRA.filter((link) => !(home && link.href === '/become-a-provider')).map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={close}
                  className="flex min-h-12 items-center rounded-xl px-3 text-[15px] font-semibold text-ink-800 active:bg-ink-100"
                >
                  {tr(link.label)}
                </Link>
              ))}
            </nav>
            <div className="mt-3 border-t border-ink-200 px-3 pt-4">
              <p className="mb-2 text-xs font-semibold text-ink-500">{tr('Appearance')}</p>
              <ThemeSegmentedControl />
            </div>
            {user && (
              <button
                type="button"
                onClick={() => {
                  close();
                  void logout();
                }}
                className="btn-secondary mt-4 w-full"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                {tr('Log out')}
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
