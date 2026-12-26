'use client';

import Link from 'next/link';
import { useState, type CSSProperties } from 'react';
import { AskAi } from '@/components/home/ask-ai';
import { Hills } from '@/components/home/hills';
import { useI18n } from '@/components/locale-provider';
import { Avatar } from '@/components/ui/avatar';
import type { ProviderSearchItem } from '@/lib/api';
import { formatBusinessName } from '@/lib/format';

/**
 * Where each pin stands: in a strip under the box (x, y), and beside the box
 * once the window is wide enough (wideX, wideY). Phones show the first four.
 */
const PLACES = [
  { x: '13%', y: '0rem', wideX: '9%', wideY: '3.5rem' },
  { x: '38%', y: '2.75rem', wideX: '91%', wideY: '2.5rem' },
  { x: '63%', y: '0rem', wideX: '11.5%', wideY: '14rem' },
  { x: '86.5%', y: '2.75rem', wideX: '88.5%', wideY: '13.5rem' },
];

export function HomeHero({ firstName, providers }: { firstName?: string; providers: ProviderSearchItem[] }) {
  const { translateMessage: tr } = useI18n();
  // The job in the box right now, so the people who do it can light up.
  const [topic, setTopic] = useState<RegExp | null>(null);
  const does = (provider: ProviderSearchItem) => Boolean(topic && provider.serviceNames?.some((name) => topic.test(name)));
  const people = providers.filter((provider) => provider.serviceNames?.length).slice(0, PLACES.length);

  return (
    <section className="relative isolate overflow-hidden bg-gradient-to-b from-home-forest via-home-night to-[#0A3135] text-white">
      <div className="page-shell pt-9 text-center md:pt-14">
        {firstName && (
          <p className="mb-3 text-md text-white/85">
            {tr('Hello')}, {firstName}
          </p>
        )}
        <h1 className="mx-auto max-w-5xl font-display text-[clamp(2.5rem,1.5rem+4.2vw,4.75rem)] font-[750] leading-[0.98] tracking-[-0.04em] text-white">
          {tr('Find someone good for the job')}
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-white/90 [text-wrap:balance]">
          {tr('Real people across Rwanda. See their prices and reviews, then ask. It is free for clients.')}
        </p>
      </div>

      <div className="relative mt-10 flex flex-col md:mt-14 xl:min-h-[31rem]">
        <div className="hero-glow absolute inset-x-0 -top-72 -z-10 h-[34rem]" aria-hidden="true" />
        <div className="hero-sun absolute -top-8 right-[9%] -z-10 h-24 w-24 rounded-full bg-sun-300 md:-top-20 md:right-[max(4%,calc(50%-26rem))] md:h-44 md:w-44" aria-hidden="true" />
        <div className="absolute inset-x-0 bottom-0 top-2 -z-10" aria-hidden="true">
          <Hills />
        </div>

        <div className="page-shell pointer-events-none relative z-20 w-full">
          <div className="pointer-events-auto mx-auto max-w-[52rem]">
            <AskAi onTopic={setTopic} />
            <p className="mt-2 flex flex-wrap items-center justify-center gap-x-2 text-center text-md text-white">
              {tr('Not sure who to ask?')}
              <Link href="/requests/new" className="inline-flex min-h-11 items-center font-semibold text-white underline decoration-sun decoration-2 underline-offset-4 hover:decoration-white">
                {tr('Post your job and let providers write to you')}
              </Link>
            </p>
          </div>
        </div>

        {people.length > 0 && (
          <ul
            aria-label={tr('Providers to start with')}
            className="relative z-10 mx-auto mt-6 h-52 w-full max-w-3xl xl:pointer-events-none xl:absolute xl:inset-x-0 xl:top-0 xl:mt-0 xl:h-auto xl:max-w-[96rem]"
          >
            {people.map((provider, index) => {
              const name = formatBusinessName(provider.businessName);
              const place = PLACES[index];
              return (
                <li
                  key={provider.id}
                  style={{ '--x': place.x, '--y': place.y, '--wx': place.wideX, '--wy': place.wideY, animationDelay: `${index * 90}ms` } as CSSProperties}
                  className="hero-pin absolute left-[var(--x)] top-[var(--y)] w-[24%] -translate-x-1/2 xl:pointer-events-auto xl:left-[var(--wx)] xl:top-[var(--wy)] xl:w-40"
                >
                  <Link href={`/providers/${provider.id}`} data-match={does(provider)} className="group flex flex-col items-center rounded-lg text-center">
                    <span className="block h-14 w-14 origin-bottom rotate-45 rounded-full rounded-br-none bg-white p-1 shadow-lg transition duration-200 group-hover:-translate-y-1 group-data-[match=true]:scale-110 group-data-[match=true]:bg-sun md:h-16 md:w-16">
                      <Avatar src={provider.avatarUrl} name={name} className="h-full w-full -rotate-45 !rounded-full text-lg" />
                    </span>
                    <span className="mt-4 max-w-full rounded-lg bg-home-forest/80 px-1 py-1.5 sm:px-2 transition-colors duration-200 group-hover:bg-home-forest group-data-[match=true]:bg-sun group-data-[match=true]:text-home-night">
                      <span className="line-clamp-2 text-2xs font-semibold sm:text-xs md:text-sm">{name}</span>
                      <span className="hidden text-xs opacity-90 sm:line-clamp-2">{tr(provider.serviceNames![0])}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <div className="h-6 flex-1 md:min-h-12" />
        <div className="imigongo-band relative text-canvas" aria-hidden="true" />
      </div>
    </section>
  );
}
