import { MarketplaceHome } from '@/components/home/marketplace-home';
import { homeData } from '@/lib/home-data';
import { pageMetadata } from '@/lib/seo';

export const revalidate = 300;

const title = 'BII LocalFinder: shaka abatanga serivisi mu Rwanda';

export const metadata = {
  ...pageMetadata({
    title,
    description:
      'Shaka abafotora, abakora amazi, amashanyarazi, isuku n’abategura ibirori mu Rwanda. Reba ibiciro n’ibitekerezo, ubaze igiciro ku buntu, wishyure ukora akazi ubwe.',
    path: '/',
    language: 'rw' as const,
  }),
  title: { absolute: title },
};

export default async function KinyarwandaHomePage() {
  return <MarketplaceHome {...await homeData()} />;
}
