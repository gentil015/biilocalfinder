import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CategoryView } from '@/components/category-view';
import { formatBusinessName } from '@/lib/format';
import { jsonLd } from '@/lib/json-ld';
import { SITE_URL, absoluteUrl, pageMetadata } from '@/lib/seo';
import { serviceData } from '@/lib/service-data';
import { SERVICE_PAGES } from '@/lib/service-pages';

export const revalidate = 600;

type Props = { params: Promise<{ slug: string }> };

const pageFor = async (params: Props['params']) => {
  const { slug } = await params;
  return SERVICE_PAGES.find((item) => item.slug === slug) ?? notFound();
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await pageFor(params);
  const { providers } = await serviceData(page);
  return {
    ...pageMetadata({ title: page.metaTitle, description: `${page.intro} Asking is free.`, path: `/categories/${page.slug}` }),
    // A list with nobody on it helps no one who comes from a search engine. It
    // opens to them by itself when the first provider joins.
    ...(providers?.length === 0 ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function CategoryPage({ params }: Props) {
  const page = await pageFor(params);
  const { categoryId, providers } = await serviceData(page);
  const url = absoluteUrl(`/categories/${page.slug}`);

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': url,
        url,
        name: page.title,
        description: page.intro,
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
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'All services', item: absoluteUrl('/categories') },
          { '@type': 'ListItem', position: 3, name: page.title, item: url },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structuredData) }} />
      <CategoryView page={page} categoryId={categoryId} initialProviders={providers} />
    </>
  );
}
