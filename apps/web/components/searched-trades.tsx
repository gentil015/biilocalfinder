'use client';

import Link from '@/components/link';
import { useI18n, useLocalPath } from '@/components/locale-provider';
import { TradePicture } from '@/components/trade-picture';
import type { SearchedTrade } from '@/lib/api';
import { servicePath } from '@/lib/service-pages';

/** Nobody was found, but we do have this kind of work: a way to ask for it. */
export function SearchedTrades({ trades }: { trades: SearchedTrade[] }) {
  const { translateMessage: tr } = useI18n();
  const to = useLocalPath();
  return (
    <section aria-labelledby="searched-trades" className="surface-card p-5 sm:p-6">
      <h2 id="searched-trades" className="section-title">{tr('You can ask for this service')}</h2>
      <p className="body-text mt-1">{tr('Nobody matches your search yet. Ask for free, and providers can send you a price.')}</p>
      <ul className="mt-5 space-y-5">
        {trades.map((trade) => {
          const path = servicePath(trade.slug);
          return (
            <li key={trade.slug} className="flex items-center gap-4">
              <TradePicture words={[trade.name]} className="h-24 w-24 shrink-0 rounded-2xl" />
              <div className="min-w-0 flex-1">
                <p className="card-title">{tr(trade.name)}</p>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <Link href={`/requests/new?serviceId=${trade.serviceId}`} className="btn-primary btn-sm">{tr('Ask for a price')}</Link>
                  {path && <Link href={to(path)} className="text-link">{tr('See the service')}</Link>}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
