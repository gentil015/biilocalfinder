'use client';

import Link from '@/components/link';
import { ArrowRight } from 'lucide-react';
import { useI18n, useLocalPath } from '@/components/locale-provider';
import { useMoneyLabel } from '@/components/pricing';
import { TradePicture } from '@/components/trade-picture';
import { EmptyState, PageHeader } from '@/components/ui/page';
import type { GuidePrice } from '@/lib/api';
import { SERVICE_PAGES } from '@/lib/service-pages';

const UNITS: Record<GuidePrice['unit'], string> = {
  JOB: 'for the whole job',
  HOUR: 'for each hour',
  DAY: 'for each day',
  MONTH: 'for each month',
  PERSON: 'for each person',
};

export function GuideAmount({ price }: { price: GuidePrice }) {
  const { translateMessage: tr } = useI18n();
  const money = useMoneyLabel();
  return (
    <>
      <span className="tabular whitespace-nowrap font-semibold text-ink-950">{money(price.low, price.currency)}</span>
      {price.high > price.low && <> – <span className="tabular whitespace-nowrap font-semibold text-ink-950">{money(price.high, price.currency)}</span></>}{' '}
      {tr(UNITS[price.unit])}
    </>
  );
}

function PriceRow({ price }: { price: GuidePrice }) {
  const { translateMessage: tr } = useI18n();
  return (
    <li className="flex flex-col gap-1 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div>
        <h3 className="card-title">{tr(price.name)}</h3>
        <p className="mt-0.5 text-md text-ink-700">
          <GuideAmount price={price} />
          {price.withoutParts && <>. {tr('Parts are not in this price.')}</>}
        </p>
      </div>
      <Link href={`/requests/new?serviceId=${price.serviceId}`} className="btn-secondary w-fit shrink-0" aria-label={`${tr('Ask for a price')}: ${tr(price.name)}`}>
        {tr('Ask for a price')}
      </Link>
    </li>
  );
}

/** The usual prices of one service page, or nothing when no price was checked yet. */
export function ServicePrices({ prices }: { prices: GuidePrice[] }) {
  const { translateMessage: tr } = useI18n();
  const to = useLocalPath();
  if (!prices.length) return null;
  return (
    <section aria-labelledby="prices-heading" className="mt-12 md:mt-16">
      <h2 id="prices-heading" className="section-title">{tr('What it usually costs in Kigali')}</h2>
      <p className="body-text mt-1">{tr('Your price can be lower or higher. Ask more than one provider: it is free.')}</p>
      <ul className="mt-3 divide-y divide-ink-200 border-y border-ink-200">
        {prices.map((price) => <PriceRow key={price.serviceId} price={price} />)}
      </ul>
      <Link href={to('/prices')} className="text-link mt-3 inline-flex min-h-11 items-center gap-1.5">{tr('See all prices')}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
    </section>
  );
}

export function PricesView({ prices }: { prices: GuidePrice[] }) {
  const { translateMessage: tr } = useI18n();
  const to = useLocalPath();
  const groups = SERVICE_PAGES.map((page) => ({ page, prices: prices.filter((price) => price.category.slug === page.category) })).filter((group) => group.prices.length);
  // The oldest check: it is true for every price on the page. In numbers, because
  // not every browser can write the month in Kinyarwanda.
  const checked = prices.map((price) => price.checkedAt).sort()[0];
  return (
    <main className="page-narrow py-6 md:py-10">
      <PageHeader title="What services cost in Kigali" description="Usual prices, checked by our team. Your price can be lower or higher. Ask more than one provider: it is free." />
      {groups.length === 0 ? (
        <EmptyState title="We are still checking the prices" body="Describe your job. Providers send you their price for free." action={<Link href="/requests/new" className="btn-primary">{tr('Ask for a price')}</Link>} />
      ) : (
        <>
          <p className="text-sm text-ink-600">{tr('Checked:')} {checked.slice(5, 7)}/{checked.slice(0, 4)}</p>
          <div className="mt-6 space-y-10">
            {groups.map(({ page, prices: rows }) => (
              <section key={page.slug} aria-labelledby={`prices-${page.slug}`}>
                <div className="flex items-center gap-4">
                  <TradePicture words={[page.name]} className="h-14 w-14 shrink-0 rounded-2xl" />
                  <h2 id={`prices-${page.slug}`} className="section-title"><Link href={to(`/categories/${page.slug}`)} className="hover:underline">{tr(page.name)}</Link></h2>
                </div>
                <ul className="mt-2 divide-y divide-ink-200">{rows.map((price) => <PriceRow key={price.serviceId} price={price} />)}</ul>
              </section>
            ))}
          </div>
        </>
      )}
    </main>
  );
}
