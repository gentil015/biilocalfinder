import { MarketplaceHome } from '@/components/home/marketplace-home';

/**
 * One home for everyone. Rendered on the server without waiting for the
 * session, so the search box is there immediately (and for search engines);
 * the greeting and "My jobs" appear once we know who is signed in.
 */
export default function HomePage() {
  return <MarketplaceHome />;
}
