import Link from 'next/link';

export default function OfflinePage() {
  return (
    <main className="page-narrow flex min-h-dvh flex-col items-center justify-center py-12 text-center">
      <p className="eyebrow">BII LocalFinder</p>
      <h1 className="page-title mt-2">You&apos;re offline</h1>
      <p className="body-text mt-3 max-w-md">
        Live prices and availability need a connection. Reconnect and try again.
      </p>
      <Link href="/" className="btn-primary btn-sm mt-6">Try again</Link>
    </main>
  );
}
