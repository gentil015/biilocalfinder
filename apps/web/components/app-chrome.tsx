'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { MobileTabBar } from '@/components/mobile-tab-bar';
import { NavigationHistoryTracker } from '@/components/back-button';
import { PwaInstallPrompt } from '@/components/pwa-install-prompt';
import { CustomerAssistWidget } from '@/components/customer-assist/customer-assist-widget';

function isAuthPath(pathname: string) {
  return pathname === '/login' || pathname === '/register' || pathname === '/verify-email';
}

function isAppShellPath(pathname: string) {
  return (
    pathname.startsWith('/dashboard') ||
    pathname === '/provider' ||
    pathname.startsWith('/provider/') ||
    pathname.startsWith('/admin')
  );
}

export function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const auth = isAuthPath(pathname);
  const appShell = isAppShellPath(pathname);
  const mainRef = useRef<HTMLDivElement>(null);

  // A route change should start the user at the top of the new page. Next
  // preserves scroll position on client navigation, which is wrong for
  // full-page routes like /providers/[id] and /requests/[id].
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);

  return (
    <div className={appShell || auth ? '' : 'bg-canvas pb-[calc(5.75rem+env(safe-area-inset-bottom))] md:pb-0'}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <NavigationHistoryTracker />

      {!auth && !appShell && (
        <div className={pathname === '/' ? 'hidden md:block' : undefined}>
          <SiteHeader />
        </div>
      )}

      <div id="main-content" ref={mainRef} tabIndex={-1} className="focus:outline-none">
        {children}
      </div>

      {!auth && !appShell && <SiteFooter />}
      {!auth && !appShell && <MobileTabBar />}
      {!auth && !appShell && pathname !== '/assistant' && <CustomerAssistWidget />}

      <PwaInstallPrompt />
    </div>
  );
}
