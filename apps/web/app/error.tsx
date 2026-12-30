'use client';

import { useI18n } from '@/components/locale-provider';
import { useEffect } from 'react';
import Link from '@/components/link';
import { reportFault } from '@/lib/faults';
import { SUPPORT_EMAIL } from '@/lib/seo';

/**
 * Route-level error boundary. Without this, a failed server render or a broken
 * client page fell through to the framework's unstyled developer screen, which
 * tells a real user nothing and offers no way back.
 */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { translateMessage: tr } = useI18n();
  useEffect(() => {
    // Keep the technical detail in the console for support; the UI below stays
    // plain and reassuring for everyone else.
    console.error(error);
    reportFault(error);
  }, [error]);

  return (
    <main className="page-narrow py-12 md:py-20">
      <h1 className="page-title">{tr('This page did not load')}</h1>
      <p className="body-text mt-2 max-w-lg">
        {tr('Nothing you saved is lost. Check your internet and try again. If it keeps happening, write to us and we will help.')}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={reset} className="btn-primary">
          {tr('Try again')}
        </button>
        <Link href="/" className="btn-secondary">
          {tr('Go to the home page')}
        </Link>
        <a href={`mailto:${SUPPORT_EMAIL}`} className="btn-ghost">
          {tr('Email support')}
        </a>
      </div>
      {error.digest && <p className="meta-text mt-6">{tr('Reference:')}{' '}{error.digest}</p>}
    </main>
  );
}
