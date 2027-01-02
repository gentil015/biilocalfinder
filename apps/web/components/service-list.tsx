'use client';

import Link from '@/components/link';
import { useI18n, useLocalPath } from '@/components/locale-provider';
import { TradePicture } from '@/components/trade-picture';
import { PageHeader } from '@/components/ui/page';
import { SERVICE_GROUPS, SERVICE_PAGES } from '@/lib/service-pages';

/** Links to the service pages, with their pictures. `except` leaves out the page we are on. */
export function ServiceLinks({ except }: { except?: string }) {
  const { translateMessage: tr } = useI18n();
  const to = useLocalPath();
  return (
    <ul className="grid grid-cols-3 gap-x-2 gap-y-4 sm:gap-4 sm:grid-cols-4 lg:grid-cols-6">
      {SERVICE_PAGES.filter((page) => page.slug !== except).map((page) => (
        <li key={page.slug}>
          <Link href={to(`/categories/${page.slug}`)} className="group flex flex-col items-center gap-2.5 rounded-2xl text-center">
            <TradePicture words={[page.name]} className="aspect-square w-full max-w-28 rounded-full transition-colors group-hover:bg-ink-200" />
            <span className="text-xs font-semibold text-ink-950 sm:text-sm">{tr(page.name)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function ServiceList() {
  const { translateMessage: tr } = useI18n();
  const to = useLocalPath();
  return (
    <main className="page-shell py-6 md:py-10">
      <PageHeader title="Services in Rwanda" description="Choose one to see who does it and what they charge." />
      <nav aria-label={tr('Choose a service')} className="mb-10 flex flex-wrap gap-2">
        {SERVICE_GROUPS.map((group) => (
          <a key={group.slug} href={`#${group.slug}`} className="chip-interactive">{tr(group.name)}</a>
        ))}
      </nav>
      <div className="space-y-12">
        {SERVICE_GROUPS.map((group) => (
          <section key={group.slug} id={group.slug} aria-labelledby={`${group.slug}-heading`} className="scroll-mt-20">
            <h2 id={`${group.slug}-heading`} className="section-title">{tr(group.name)}</h2>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {SERVICE_PAGES.filter((page) => page.category.startsWith(`${group.slug}-`)).map((page) => (
                <li key={page.slug} className="surface-card-interactive group relative flex items-center gap-4 p-4">
                  <TradePicture words={[page.name]} className="h-24 w-24 shrink-0 rounded-2xl" />
                  <div className="min-w-0">
                    <h3 className="card-title">
                      <Link href={to(`/categories/${page.slug}`)} className="after:absolute after:inset-0 after:content-['']">{tr(page.title)}</Link>
                    </h3>
                    <p className="mt-1 line-clamp-3 text-sm text-ink-600">{tr(page.intro)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
