import { MarketplaceHome } from '@/components/home/marketplace-home';
import { homeData } from '@/lib/home-data';
import { languagePair } from '@/lib/page-language';

export const revalidate = 300;

export const metadata = { alternates: { canonical: '/', languages: languagePair('/') } };

/**
 * One home for everyone. The server sends the search, the services and the
 * providers; the greeting and "My jobs" appear once we know who is signed in.
 */
export default async function HomePage() {
  return <MarketplaceHome {...await homeData()} />;
}
