'use client';

import { useEffect } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

/**
 * Last-resort boundary: the root layout itself failed, so this replaces the
 * whole document. No shared components or fonts can be assumed here.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#F6F8F7', color: '#10243E', fontFamily: 'system-ui, sans-serif' }}>
        <main
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
          }}
        >
          <div
            style={{
              maxWidth: '480px',
              width: '100%',
              background: '#FFFFFF',
              border: '1px solid #D9E0E3',
              borderRadius: '16px',
              padding: '32px',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: '28px', lineHeight: 1 }} aria-hidden="true">
              <AlertTriangle style={{ margin: '0 auto', color: '#9C5C04' }} />
            </div>
            <h1 style={{ marginTop: '16px', fontSize: '22px' }}>Something went wrong</h1>
            <p style={{ marginTop: '8px', fontSize: '14px', lineHeight: 1.6, color: '#3D4D5F' }}>
              The page could not load. Try again, or open BII LocalFinder from the start.
            </p>
            <div style={{ marginTop: '24px', display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={reset}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: '#0F5C4D',
                  color: '#FFFFFF',
                  border: 0,
                  borderRadius: '8px',
                  padding: '13px 18px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <RefreshCw size={16} aria-hidden="true" /> Try again
              </button>
              {/* A full page load on purpose: the app shell has crashed, so client
                  navigation can't be relied on to recover. */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a
                href="/"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  border: '1px solid #D9E0E3',
                  borderRadius: '8px',
                  padding: '13px 18px',
                  fontWeight: 700,
                  color: '#0F5C4D',
                  textDecoration: 'none',
                }}
              >
                Go home
              </a>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
