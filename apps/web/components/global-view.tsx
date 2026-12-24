'use client';

import Link from 'next/link';
import { GlobalWaitlistForm } from '@/components/global-waitlist-form';
import { useI18n } from '@/components/locale-provider';
import { COUNTRIES } from '@/lib/countries';

/** For people outside Rwanda: what works today, and how to hear about the rest. */
export function GlobalView({ showCountries }: { showCountries: boolean }) {
  const { translateMessage: tr } = useI18n();
  return (
    <main className="page-shell py-8 md:py-16">
      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-16">
        <div>
          <h1 className="page-title max-w-xl">{tr('BII LocalFinder works in Rwanda today. Your country could be next.')}</h1>
          <p className="body-text mt-4 max-w-prose">
            {tr('We open one place at a time, when there are real providers to hire. Leave your email and we will write when your area opens.')}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/search" className="btn-primary">{tr('Find a service in Rwanda')}</Link>
            <Link href="/register?role=provider" className="btn-secondary">{tr('Offer your services')}</Link>
          </div>
          <span className="imigongo-band mt-10 hidden max-w-xs text-brand-700 lg:block" aria-hidden="true" />
          {showCountries && (
            <section className="mt-10" aria-labelledby="countries-heading">
              <h2 id="countries-heading" className="section-title">{tr('Where you can join the list')}</h2>
              <ul className="mt-4 flex flex-wrap gap-2">
                {COUNTRIES.map((country) => (
                  <li key={country.code} className="chip">
                    {country.name}
                    {country.code === 'RW' && <span className="font-semibold text-brand-700">{tr('Open now')}</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <section id="waitlist" className="surface-card scroll-mt-24 p-5 sm:p-7" aria-labelledby="waitlist-heading">
          <h2 id="waitlist-heading" className="section-title">{tr('Tell me when my area opens')}</h2>
          <p className="body-text mt-1.5">{tr('We only write when there is real news.')}</p>
          <GlobalWaitlistForm />
        </section>
      </div>
    </main>
  );
}
