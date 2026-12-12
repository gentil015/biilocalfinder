'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RefreshCw } from 'lucide-react';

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
    <main className="page-shell flex min-h-[60vh] items-center py-12">
      <div className="mx-auto w-full max-w-lg rounded-2xl border border-ink-200 bg-surface p-6 text-center shadow-xs sm:p-8">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-warning-50 text-warning-700">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </span>
        <h1 className="mt-4 font-display text-2xl font-extrabold tracking-tight text-ink-950">
          Something went wrong on this page
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-600">
          Your data is safe. Try loading the page again. If it keeps happening, go back to the
          home page or contact support.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={reset} className="btn-primary">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Try again
          </button>
          <Link href="/" className="btn-secondary">
            Go home
          </Link>
          <a href="mailto:support@biilocalfinder.com" className="btn-ghost">
            Contact support
          </a>
        </div>
      </div>
    </main>
  );
}
