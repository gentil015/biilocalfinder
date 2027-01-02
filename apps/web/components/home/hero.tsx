'use client';

import Link from '@/components/link';
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { AskAi } from '@/components/home/ask-ai';
import { useI18n, useLocalPath } from '@/components/locale-provider';
import { TradePicture } from '@/components/trade-picture';
import { Avatar } from '@/components/ui/avatar';
import type { ProviderSearchItem } from '@/lib/api';
import { formatBusinessName } from '@/lib/format';
import { POPULAR_SERVICES } from '@/lib/service-pages';

/** The question and the box on the left; a warm room with real providers on the right. */
export function HomeHero({ firstName, providers }: { firstName?: string; providers: ProviderSearchItem[] }) {
  const { translateMessage: tr } = useI18n();
  const to = useLocalPath();
  // The job in the box right now, so the people who do it can light up.
  const [topic, setTopic] = useState<RegExp | null>(null);
  const does = (provider: ProviderSearchItem) => Boolean(topic && provider.serviceNames?.some((name) => topic.test(name)));
  const people = providers.filter((provider) => provider.serviceNames?.length).slice(0, 4);

  return (
    <section className="page-shell grid gap-8 pt-6 md:pt-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-12">
      <div className="min-w-0 lg:py-6">
        {firstName && (
          <p className="mb-2 text-md text-ink-600">
            {tr('Hello')}, {firstName}
          </p>
        )}
        <h1 className="font-display text-[clamp(2.4rem,1.6rem+3.2vw,4.25rem)] font-[750] leading-none tracking-[-0.04em] text-ink-950">
          {tr('Find someone good for the job')}
        </h1>
        <p className="mb-6 mt-4 max-w-xl text-lg text-ink-600">
          {tr('Real people across Rwanda. See their prices and reviews, then ask. It is free for clients.')}
        </p>
        <AskAi onTopic={setTopic} />
        <nav aria-labelledby="popular-services" className="mt-7">
          <div className="flex items-center justify-between gap-4">
            <h2 id="popular-services" className="text-md font-semibold text-ink-950">{tr('Choose a service')}</h2>
            <Link href={to('/categories')} className="text-link shrink-0">{tr('See all')}</Link>
          </div>
          <ul className="scroll-x -mx-4 mt-3 flex gap-3 px-4 sm:mx-0 sm:px-0">
            {POPULAR_SERVICES.map((page) => (
              <li key={page.slug} className="w-20 shrink-0">
                <Link href={to(`/categories/${page.slug}`)} className="group flex flex-col items-center gap-2 rounded-2xl text-center">
                  <TradePicture words={[page.name]} className="h-[4.5rem] w-[4.5rem] rounded-full transition-colors group-hover:bg-ink-200" />
                  <span className="text-xs font-semibold text-ink-950">{tr(page.name)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="mt-6 text-md text-ink-600">{tr('Not sure who to ask?')}</p>
        <Link href="/requests/new" className="btn-secondary mt-2 h-auto min-h-12 whitespace-normal py-2 text-left max-sm:w-full">
          <Plus className="h-5 w-5 shrink-0" aria-hidden="true" />
          {tr('Post your job and let providers write to you')}
        </Link>
      </div>

      <div className="relative isolate flex min-h-[24rem] flex-col justify-end overflow-hidden rounded-3xl bg-ink-100 sm:min-h-[30rem]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/rooms/welcome.webp" alt="" width={900} height={1000} fetchPriority="high" className="absolute inset-0 -z-10 h-full w-full object-cover" />
        {people.length > 0 && (
          <ul aria-label={tr('Providers to start with')} className="grid gap-2 p-3 sm:grid-cols-2 sm:p-4">
            {people.map((provider, index) => {
              const name = formatBusinessName(provider.businessName);
              return (
                <li key={provider.id} className={`min-w-0 ${index > 1 ? 'max-sm:hidden' : ''}`}>
                  <Link
                    href={`/providers/${provider.id}`}
                    data-match={does(provider)}
                    className="flex min-h-14 items-center gap-2.5 rounded-full bg-surface p-1.5 pr-4 text-ink-950 shadow-lg transition-colors duration-200 hover:bg-ink-100 data-[match=true]:bg-sun data-[match=true]:text-home-night"
                  >
                    <Avatar src={provider.avatarUrl} name={name} className="h-11 w-11 text-sm" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{name}</span>
                      <span className="block truncate text-xs opacity-80">{tr(provider.serviceNames![0])}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
