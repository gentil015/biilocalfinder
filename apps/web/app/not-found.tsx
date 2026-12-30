import Link from '@/components/link';

export const metadata = { title: 'This page is not here' };

export default function NotFound() {
  return (
    <main className="page-shell py-12 md:py-20">
      <div className="surface-dark relative isolate overflow-hidden rounded-3xl px-6 py-12 sm:px-12 sm:py-20">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/rooms/home.webp" alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" />
        <div className="photo-shade absolute inset-0 -z-10" aria-hidden="true" />
        <div className="relative max-w-lg">
          <h1 className="font-display text-display text-white">This page is not here</h1>
          <p className="mt-4 text-lg text-white/80">
            The link may be old, or the page may have moved. You can search for a provider or go back to the start.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/search" className="btn-on-dark">
              Find a provider
            </Link>
            <Link href="/" className="btn-on-dark-ghost bg-home-night/50">
              Go to the home page
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
