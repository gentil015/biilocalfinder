/** Kept as plain HTML: the service worker shows it with no connection at all. */
export default function OfflinePage() {
  return (
    <main className="page-narrow flex min-h-[70dvh] flex-col items-start justify-center py-12">
      <span className="imigongo-band mb-6 max-w-32 text-sun" aria-hidden="true" />
      <h1 className="page-title">No internet connection</h1>
      <p className="body-text mt-2 max-w-md">Check your data or Wi-Fi. Nothing you sent before is lost.</p>
      {/* A full page load, because client navigation needs the network too. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="btn-primary mt-6">Try again</a>
    </main>
  );
}
