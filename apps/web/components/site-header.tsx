'use client';

import Link from '@/components/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ChevronRight, LayoutDashboard, LogOut, Menu, Plus, ShieldCheck, Sparkles, type LucideIcon } from 'lucide-react';
import { BrandMark } from '@/components/brand-mark';
import { BackButton, useCanGoBack } from '@/components/back-button';
import { useAuth, useSession } from '@/components/auth-provider';
import { useI18n, useLocalPath } from '@/components/locale-provider';
import { plainPath } from '@/lib/page-language';
import { NotificationBell } from '@/components/notification-bell';
import { Sheet } from '@/components/ui/sheet';
import { ThemeSegmentedControl, ThemeToggle } from '@/components/theme-toggle';

type NavLink = {
  href: string;
  label: string;
  match?: string[];
  icon?: LucideIcon;
  /** Hides the link in the top bar on screens too narrow for it in every language. */
  hide?: string;
};

const ASK_AI: NavLink = { href: '/find', label: 'Ask AI', icon: Sparkles };

const GUEST_LINKS: NavLink[] = [
  ASK_AI,
  { href: '/search', label: 'Find a provider' },
  { href: '/ideas', label: 'Ideas' },
  { href: '/#how-it-works', label: 'How it works', hide: 'max-xl:hidden' },
  { href: '/become-a-provider', label: 'Offer your services', hide: 'max-lg:hidden' },
];

const MEMBER_LINKS: NavLink[] = [
  { ...ASK_AI, hide: 'max-lg:hidden' },
  { href: '/search', label: 'Find a provider' },
  { href: '/ideas', label: 'Ideas', hide: 'max-lg:hidden' },
  { href: '/requests', label: 'My jobs', match: ['/bookings', '/disputes'] },
  { href: '/messages', label: 'Messages' },
];

/** Only what the phone tab bar does not already offer. */
const MENU_EXTRA: NavLink[] = [
  ASK_AI,
  { href: '/ideas', label: 'Ideas' },
  { href: '/#how-it-works', label: 'How it works' },
  { href: '/become-a-provider', label: 'Offer your services' },
  { href: '/settings/languages', label: 'Language' },
  { href: '/settings/app', label: 'App and data' },
  { href: '/assistant', label: 'Help' },
];

export function SiteHeader() {
  const pathname = plainPath(usePathname());
  const to = useLocalPath();
  const { user, loading, logout } = useAuth();
  const { isProvider, isAdmin } = useSession();
  const { translateMessage: tr } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  const canGoBack = useCanGoBack();
  const close = () => setMenuOpen(false);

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
      <header className="sticky top-0 z-40 border-b border-ink-200 bg-canvas">
        <div className="page-shell flex h-14 items-center gap-2 sm:h-16 sm:gap-3">
          {canGoBack && pathname !== '/' && (
            <BackButton variant="icon" label={tr('Go back')} className="-ml-3 md:hidden" />
          )}
          <BrandMark />

          <nav aria-label={tr('Main')} className="ml-2 hidden items-center md:flex lg:ml-6">
            {(user ? MEMBER_LINKS : GUEST_LINKS).map((link) => (
              <Link
                key={link.href}
                href={to(link.href)}
                aria-current={isCurrent(link) ? 'page' : undefined}
                className={`${link.hide ?? ''} flex h-10 items-center whitespace-nowrap rounded-full px-3 text-md font-medium transition-colors lg:px-4 ${
                  isCurrent(link) ? 'bg-ink-100 text-ink-950' : 'text-ink-600 hover:text-ink-950'
                }`}
              >
                {link.icon && <link.icon className="mr-1.5 h-4 w-4 text-brand-700 max-lg:hidden" aria-hidden="true" />}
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
                  <Link href="/requests/new" className="btn-primary btn-sm hidden xl:inline-flex">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    {tr('Ask for help')}
                  </Link>
                )}
                <NotificationBell />
                <Link
                  href="/account"
                  aria-label={tr('Account')}
                  className="hidden h-10 w-10 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold uppercase text-brand-900 hover:bg-brand-200 md:flex"
                >
                  {initial}
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="btn-ghost btn-sm hidden md:inline-flex"
                >
                  {tr('Log in')}
                </Link>
                <Link href="/register" className="btn-primary btn-sm max-[359px]:px-3">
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
              className="icon-btn -mr-2 md:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <Sheet title={tr('Menu')} onClose={close} className="md:hidden">
          <nav aria-label={tr('More')} className="-mx-2 -mt-2">
            {MENU_EXTRA.filter((link) => !(home && link.href === '/become-a-provider')).map((link) => (
              <Link
                key={link.href}
                href={to(link.href)}
                onClick={close}
                className="flex min-h-12 items-center justify-between rounded-lg px-2 text-base font-medium text-ink-900 active:bg-ink-100"
              >
                <span className="flex items-center gap-2">
                  {link.icon && <link.icon className="h-5 w-5 text-brand-700" aria-hidden="true" />}
                  {tr(link.label)}
                </span>
                <ChevronRight className="h-4 w-4 text-ink-400" aria-hidden="true" />
              </Link>
            ))}
          </nav>
          <div className="mt-4 border-t border-ink-200 pt-4">
            <p className="label">{tr('Appearance')}</p>
            <ThemeSegmentedControl />
          </div>
          {user && (
            <button
              type="button"
              onClick={() => {
                close();
                void logout();
              }}
              className="btn-secondary mt-5 w-full"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              {tr('Log out')}
            </button>
          )}
        </Sheet>
      )}
    </>
  );
}
