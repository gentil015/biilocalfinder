import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Search } from 'lucide-react';
import { MARKETPLACE_NOT_FOUND_IMAGE } from '@/lib/marketplace';

export default function NotFound() {
  return (
    <main className="bg-canvas text-ink-900">
      <div className="page-shell flex min-h-[calc(100vh-8rem)] items-center py-12 sm:py-16">
        <div className="grid w-full items-center gap-10 lg:grid-cols-2 lg:gap-14">
          <div className="order-2 lg:order-1">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">Page not found</p>
            <h1 className="mt-3 font-display text-[clamp(2rem,7vw,3.5rem)] font-extrabold leading-[1.05] tracking-[-0.035em] text-ink-950">
              We couldn&apos;t find that page.
            </h1>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-ink-600">
              The link may be broken, or the page may have been moved. You can head back home or search for a
              service professional.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href="/" className="btn-primary rounded-2xl px-5">
                Go home <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/search" className="btn-secondary rounded-2xl px-5">
                <Search className="h-4 w-4" aria-hidden="true" />
                Browse services
              </Link>
            </div>
          </div>

          <div className="order-1 lg:order-2">
            <div className="relative mx-auto aspect-[4/3] w-full max-w-xl overflow-hidden rounded-[32px] border border-ink-200/80 bg-home-mist shadow-card">
              <Image
                src={MARKETPLACE_NOT_FOUND_IMAGE}
                alt="A friendly illustration showing that the page was not found"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 560px"
                className="object-cover"
              />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
