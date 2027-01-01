'use client';

import { useEffect, useRef, useState } from 'react';
import { ExternalLink, MapPin, PhoneCall } from 'lucide-react';
import { FindSomeone } from '@/components/find-someone';
import { useI18n } from '@/components/locale-provider';
import { Sheet } from '@/components/ui/sheet';
import { googleBusinessesApi, type FoundOnGoogle, type GoogleBusiness, type GoogleBusinessSearch } from '@/lib/api';

const FIRST = 3;
/** With this many of our own, nobody needs more. */
export const ENOUGH_PROVIDERS = 3;

/**
 * Businesses from Google Maps, under a short list of our own. They never get
 * our badges, prices or booking button: they did not join. Each search counts
 * against a daily limit, so it waits until the list is near the screen and the
 * visitor has stopped typing. Without a list there is a link to the search in
 * Google Maps.
 */
export function GoogleBusinesses({ search, need, place, askBii = false, className = '' }: { search: GoogleBusinessSearch; need?: string; place?: string; /** Also offer to look for someone, where the page has no form for it. */ askBii?: boolean; className?: string }) {
  const { translateMessage: tr } = useI18n();
  const top = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [found, setFound] = useState<(FoundOnGoogle & { key: string }) | null>(null);
  const [all, setAll] = useState(false);
  const [asking, setAsking] = useState(false);
  const [chosen, setChosen] = useState<GoogleBusiness | null>(null);
  const { q, serviceId, categoryId, lat, lng } = search;
  const key = JSON.stringify([q?.trim().toLowerCase(), serviceId, categoryId, lat?.toFixed(2), lng?.toFixed(2)]);

  useEffect(() => {
    // Search robots would use up the searches of the day.
    if (!top.current || /bot|crawl|spider|slurp/i.test(navigator.userAgent)) return;
    const watch = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: '200px' });
    watch.observe(top.current);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    if (!near || !(serviceId || categoryId || (q?.trim().length ?? 0) >= 2)) return;
    let gone = false;
    const timer = window.setTimeout(() => {
      // An extra: when it fails, the page is as it was.
      googleBusinessesApi.find({ q, serviceId, categoryId, lat, lng }).then((answer) => !gone && setFound({ key, ...answer }), () => undefined);
    }, 900);
    return () => {
      gone = true;
      window.clearTimeout(timer);
    };
    // `key` is every part of the search.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [near, key]);

  const items = found?.key === key ? found.items : [];
  const mapsUrl = found?.key === key ? found.mapsUrl : null;
  return (
    <div ref={top}>
      {items.length > 0 && (
        <section aria-labelledby="google-businesses" className={className}>
          <h2 id="google-businesses" className="section-title">{tr('More businesses on Google Maps')}</h2>
          <p className="body-text mt-1">{tr('These businesses are not on BII LocalFinder. We have not checked them.')}</p>
          <ul className="mt-4 divide-y divide-ink-200 rounded-3xl border border-ink-200 px-5">
            {items.slice(0, all ? undefined : FIRST).map((item) => (
              <li key={item.id} className="py-4 sm:flex sm:items-center sm:justify-between sm:gap-5">
                <div className="min-w-0">
                  <h3 className="wrap-anywhere font-semibold text-ink-950">{item.name}</h3>
                  <p className="mt-0.5 flex gap-1.5 text-sm text-ink-600">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    {item.address}
                  </p>
                </div>
                <div className="mt-3 flex flex-wrap gap-2 sm:mt-0 sm:shrink-0 sm:flex-col">
                  <button type="button" onClick={() => setChosen(item)} aria-label={`${tr('Ask BII to contact them')}: ${item.name}`} className="btn-secondary">
                    <PhoneCall className="h-4 w-4" aria-hidden="true" /> {tr('Ask BII to contact them')}
                  </button>
                  <a href={item.url} target="_blank" rel="noreferrer nofollow" aria-label={`${tr('Open in Google Maps')}: ${item.name}`} className="btn-ghost">
                    <ExternalLink className="h-4 w-4" aria-hidden="true" /> {tr('Open in Google Maps')}
                  </a>
                </div>
              </li>
            ))}
          </ul>
          {!all && items.length > FIRST && (
            <button type="button" onClick={() => setAll(true)} className="btn-secondary mt-3">{tr('Show more')}</button>
          )}
          {/* Google asks for this name, in this style, never translated. */}
          <p className="mt-2 text-sm text-ink-600">
            <a href="https://maps.google.com/help/terms_maps" target="_blank" rel="noreferrer nofollow" translate="no" className="whitespace-nowrap font-[Roboto,sans-serif] font-normal">Google Maps</a>
          </p>
        </section>
      )}
      {!items.length && mapsUrl && (
        <section aria-labelledby="google-link" className={className}>
          <h2 id="google-link" className="section-title">{tr('Need more choices?')}</h2>
          <p className="body-text mt-1">{tr('You can also look on Google Maps. We have not checked the businesses there.')}</p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {askBii && (
              <button type="button" onClick={() => setAsking(true)} className="btn-primary min-h-12">
                <PhoneCall className="h-4 w-4" aria-hidden="true" /> {tr('Find someone for me')}
              </button>
            )}
            <a href={mapsUrl} target="_blank" rel="noreferrer nofollow" className="btn-secondary min-h-12">
              <ExternalLink className="h-4 w-4" aria-hidden="true" /> {tr('Search on Google Maps')}
            </a>
          </div>
        </section>
      )}
      {asking && (
        <Sheet title={tr('Find someone for me')} onClose={() => setAsking(false)}>
          <FindSomeone need={need} place={place} className="!bg-transparent !p-0" />
        </Sheet>
      )}
      {chosen && (
        <Sheet title={tr('Ask BII to contact them')} onClose={() => setChosen(null)}>
          <FindSomeone key={chosen.id} business={chosen} need={need} place={place} className="!bg-transparent !p-0" />
        </Sheet>
      )}
    </div>
  );
}
