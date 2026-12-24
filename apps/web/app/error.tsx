'use client';

import { useEffect } from 'react';
import Link from 'next/link';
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
  useEffect(() => {
    // Keep the technical detail in the console for support; the UI below stays
    // plain and reassuring for everyone else.
    console.error(error);
  }, [error]);

  return (
    <main className="page-narrow py-12 md:py-20">
      <h1 className="page-title">This page did not load</h1>
      <p className="body-text mt-2 max-w-lg">
        Nothing you saved is lost. Check your internet and try again. If it keeps happening, write to us and we will help.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={reset} className="btn-primary">
          Try again
        </button>
        <Link href="/" className="btn-secondary">
          Go to the home page
        </Link>
        <a href={`mailto:${SUPPORT_EMAIL}`} className="btn-ghost">
          Email support
        </a>
      </div>
      {error.digest && <p className="meta-text mt-6">Reference: {error.digest}</p>}
    </main>
  );
}
