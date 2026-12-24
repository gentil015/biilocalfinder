'use client';

import { usePathname } from 'next/navigation';
import { ProviderShell } from '@/components/provider-shell';
import { RequireProvider } from '@/components/require-provider';

export default function ProviderLayout({ children }: { children: React.ReactNode }) {
  // Setup is a focused, full-screen flow: no menu before there is a business.
  const isOnboarding = usePathname().startsWith('/provider/onboarding');
  return (
    <RequireProvider>{isOnboarding ? children : <ProviderShell>{children}</ProviderShell>}</RequireProvider>
  );
}
