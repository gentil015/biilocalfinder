'use client';

import { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { usePathname, useRouter } from 'next/navigation';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { MobileTabBar } from '@/components/mobile-tab-bar';
import { NavigationHistoryTracker } from '@/components/back-button';
import { NotificationArrival } from '@/components/notification-arrival';
import { useSession } from '@/components/auth-provider';
import { useI18n } from '@/components/locale-provider';
import { ProviderShell } from '@/components/provider-shell';
import { plainPath } from '@/lib/page-language';
import { ErrorState, LoadingBlock } from '@/components/ui/page';
import { trackVisit } from '@/lib/visit';
import { ConnectionNotice } from '@/components/connection-notice';
import { saveJobsForOffline } from '@/lib/offline-jobs';
import { tellWorker } from '@/lib/low-data';

// Not needed to read or use a page, so it loads after it.
const PwaInstallPrompt = dynamic(
  () => import('@/components/pwa-install-prompt').then((module) => module.PwaInstallPrompt),
  { ssr: false },
);

const within = (pathname: string, bases: string[]) =>
  bases.some((base) => pathname === base || pathname.startsWith(`${base}/`));

/** Pages that bring their own frame. */
const APP_SHELL = ['/dashboard', '/provider', '/admin'];
const AUTH = ['/login', '/register', '/verify-email', '/forgot-password', '/reset-password', '/auth', '/connect-ai'];
/** Pages clients and providers share; providers see them inside their workspace. */
const SHARED = ['/messages', '/bookings', '/notifications', '/disputes'];
/** Personal pages: a signed-out visitor logs in first, then comes back here. */
const MEMBERS_ONLY = ['/requests', '/bookings', '/messages', '/notifications', '/disputes', '/account', '/saved', '/saved-searches'];
/** Public pages, where a visitor may need company and legal links. */
const WITH_FOOTER = ['/search', '/categories', '/providers', '/service-offerings', '/become-a-provider', '/join', '/ideas', '/global', '/terms'];

export function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = plainPath(usePathname());
  const router = useRouter();
  const { user, isProvider, loading, unreachable, refresh } = useSession();
  const { translateMessage: tr } = useI18n();

  useEffect(() => trackVisit(), []);
  useEffect(() => void tellWorker().catch(() => undefined), []);

  // After the page itself, so it never slows one down.
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    const timer = window.setTimeout(() => void saveJobsForOffline(userId, isProvider).catch(() => undefined), 5000);
    return () => window.clearTimeout(timer);
  }, [userId, isProvider]);

  // Every new page starts at the top; Next otherwise keeps the scroll position.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);

  // Writing a request is open to everyone; logging in happens when it is sent.
  const needsLogin = !loading && !user && !unreachable && within(pathname, MEMBERS_ONLY) && pathname !== '/requests/new';
  useEffect(() => {
    if (needsLogin) router.replace(`/login?next=${encodeURIComponent(pathname + window.location.search)}`);
  }, [needsLogin, pathname, router]);

  const shared = within(pathname, SHARED);
  const bare = within(pathname, APP_SHELL) || within(pathname, AUTH) || (shared && (loading || isProvider));

  // Signed in, but it cannot be checked now: say so, and do not ask for the password.
  const waiting = unreachable && !user && (within(pathname, APP_SHELL) || within(pathname, MEMBERS_ONLY));

  let content = children;
  if (waiting) {
    content = (
      <main className="page-narrow py-10">
        <ErrorState title="Could not reach BII" body="Check your internet. You are still logged in." onRetry={() => void refresh()} />
      </main>
    );
  } else if (needsLogin || (shared && loading)) {
    // Which page and frame to show depends on who is signed in; wait, don't flash.
    content = (
      <main className="page-narrow py-10">
        <LoadingBlock label={tr('Loading…')} />
      </main>
    );
  } else if (shared && isProvider) {
    content = <ProviderShell>{children}</ProviderShell>;
  }

  return (
    <div className={bare ? '' : 'bg-canvas pb-[calc(3.75rem+env(safe-area-inset-bottom))] md:pb-0'}>
      <a href="#main-content" className="skip-link">
        {tr('Skip to main content')}
      </a>
      <NavigationHistoryTracker />
      <NotificationArrival />
      <ConnectionNotice />
      {!bare && <SiteHeader />}
      <div id="main-content" tabIndex={-1} className="focus:outline-none">
        {content}
      </div>
      {!bare && (pathname === '/' || within(pathname, WITH_FOOTER)) && <SiteFooter />}
      {!bare && <MobileTabBar />}
      <PwaInstallPrompt />
    </div>
  );
}
