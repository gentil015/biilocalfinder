import type { GuidePrice } from '@/lib/api';
import { readPublic } from '@/lib/home-data';
import { pageMetadata } from '@/lib/seo';

/** Checked prices only. An empty list also when the API does not answer. */
export const guidePrices = async () => (await readPublic<GuidePrice[]>('/price-guide')) ?? [];

const TEXT = {
  en: { title: 'What services cost in Kigali: cleaners, plumbers, electricians and more', description: 'Usual prices in Rwandan francs for cleaning, plumbing, electrical work, events and more in Kigali. Compare, then ask providers for a price for free.' },
  rw: { title: 'Ibiciro bya serivisi i Kigali: isuku, amazi, amashanyarazi n’ibindi', description: 'Ibiciro bisanzwe mu mafaranga y’u Rwanda by’isuku, amazi, amashanyarazi, ibirori n’ibindi i Kigali. Gereranya, hanyuma ubaze abatanga serivisi igiciro ku buntu.' },
};

export async function pricesMetadata(language: 'en' | 'rw') {
  return {
    ...pageMetadata({ ...TEXT[language], path: '/prices', language }),
    // Opens to search engines by itself with the first price.
    ...((await guidePrices()).length ? {} : { robots: { index: false, follow: true } }),
  };
}
