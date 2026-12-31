import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CategoryView } from '@/components/category-view';
import { formatBusinessName } from '@/lib/format';
import { jsonLd } from '@/lib/json-ld';
import { SITE_URL, absoluteUrl, pageMetadata } from '@/lib/seo';
import { loadLocale, translateMessage } from '@/lib/locales';
import { kinyarwandaPath } from '@/lib/page-language';
import { serviceData } from '@/lib/service-data';
import { guidePrices } from '@/lib/price-guide';
import { SERVICE_PAGES } from '@/lib/service-pages';

type Language = 'en' | 'rw';

const pageFor = (slug: string) => SERVICE_PAGES.find((item) => item.slug === slug) ?? notFound();

/** Texts for the head of the page; the page itself reads the language from its address. */
async function wordsIn(language: Language) {
  await loadLocale(language);
  return (text: string) => translateMessage(language, text);
}

export async function serviceMetadata(slug: string, language: Language): Promise<Metadata> {
  const page = pageFor(slug);
  const tr = await wordsIn(language);
  const { providers } = await serviceData(page);
  return {
    ...pageMetadata({ title: page.metaTitle[language], description: tr(page.intro), path: `/categories/${page.slug}`, language }),
    // A list with nobody on it helps no one who comes from a search engine. It
    // opens to them by itself when the first provider joins.
    ...(providers?.length === 0 ? { robots: { index: false, follow: true } } : {}),
  };
}

/** One service's page, for /categories/<slug> and /rw/categories/<slug>. */
export async function ServiceRoute({ slug, language }: { slug: string; language: Language }) {
  const page = pageFor(slug);
  const tr = await wordsIn(language);
  const addressOf = (path: string) => absoluteUrl(language === 'rw' ? kinyarwandaPath(path)! : path);
  const [{ categoryId, providers, jobs }, prices] = await Promise.all([serviceData(page), guidePrices()]);
  const url = addressOf(`/categories/${page.slug}`);

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': url,
        url,
        name: tr(page.title),
        description: tr(page.intro),
        inLanguage: language,
        isPartOf: { '@id': `${SITE_URL}/#website` },
        ...(providers?.length
          ? {
              mainEntity: {
                '@type': 'ItemList',
                numberOfItems: providers.length,
                itemListElement: providers.map((provider, index) => ({
                  '@type': 'ListItem',
                  position: index + 1,
                  name: formatBusinessName(provider.businessName),
                  url: absoluteUrl(`/providers/${provider.id}`),
                })),
              },
            }
          : {}),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: tr('Home'), item: addressOf('/') },
          { '@type': 'ListItem', position: 2, name: tr('All services'), item: addressOf('/categories') },
          { '@type': 'ListItem', position: 3, name: tr(page.title), item: url },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structuredData) }} />
      <CategoryView page={page} categoryId={categoryId} initialProviders={providers} jobs={jobs} prices={prices.filter((price) => price.category.slug === page.category)} />
    </>
  );
}
