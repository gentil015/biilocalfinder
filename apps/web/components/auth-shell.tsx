'use client';

import type { ReactNode } from 'react';
import { BrandMark } from '@/components/brand-mark';
import { BackButton, useCanGoBack } from '@/components/back-button';
import { useI18n } from '@/components/locale-provider';
import { ThemeToggle } from '@/components/theme-toggle';

const POINTS = {
  client: [
    ['See who has been checked', 'A badge means our team has checked the provider’s documents.'],
    ['Compare before you choose', 'Ask several providers for a price and read reviews from finished jobs.'],
    ['Pay the provider directly', 'You agree the price together. We never handle that money.'],
  ],
  provider: [
    ['Get requests near you', 'Clients describe the job. You see the ones that match your services.'],
    ['Set your own price', 'Send an offer, discuss it in the chat and agree before you start.'],
    ['Build a record of good work', 'Reviews come only from clients whose job you finished.'],
  ],
} as const;

/** The frame for signing in, signing up and recovering an account. */
export function AuthShell({
  title,
  subtitle,
  audience = 'client',
  footer,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  audience?: 'client' | 'provider';
  footer?: ReactNode;
  children: ReactNode;
}) {
  const { translateMessage: tr } = useI18n();
  const canGoBack = useCanGoBack();

  return (
    <main className="min-h-dvh bg-surface lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(24rem,34rem)]">
      <div className="flex min-h-dvh flex-col px-4 sm:px-8">
        <div className="mx-auto flex w-full max-w-md items-center justify-between py-3 lg:max-w-none">
          <BrandMark />
          <ThemeToggle />
        </div>
        <div className="mx-auto w-full max-w-md flex-1 pb-12 pt-4 sm:pt-10">
          {canGoBack && <BackButton variant="link" label={tr('Back')} fallbackHref="/" className="mb-2" />}
          <h1 className="page-title">{title}</h1>
          {subtitle && <div className="body-text mt-2">{subtitle}</div>}
          <div className="mt-7">{children}</div>
          {footer && <p className="mt-8 border-t border-ink-200 pt-4 text-md text-ink-600">{footer}</p>}
        </div>
      </div>

      <aside className="sticky top-0 m-3 hidden h-[calc(100dvh-1.5rem)] overflow-hidden rounded-3xl bg-home-night text-white lg:flex lg:flex-col lg:justify-end">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/rooms/welcome.webp" alt="" className="absolute inset-x-0 top-0 h-[62%] w-full object-cover object-bottom" />
        <div className="absolute inset-0 bg-gradient-to-t from-home-night from-[38%] to-transparent to-[56%]" aria-hidden="true" />
        <ul className="relative space-y-6 p-10 xl:p-12">
          {POINTS[audience].map(([heading, body]) => (
            <li key={heading}>
              <p className="font-display text-xl font-semibold">{tr(heading)}</p>
              <p className="mt-1 text-md text-white/85">{tr(body)}</p>
            </li>
          ))}
        </ul>
      </aside>
    </main>
  );
}
