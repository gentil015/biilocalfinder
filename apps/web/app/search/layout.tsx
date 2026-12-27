import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Search local service providers in Rwanda',
  description:
    'Search photographers, plumbers, electricians, cleaners, painters, DJs and more in Rwanda. Filter by place, price and rating, compare providers and ask for a price for free.',
  path: '/search',
});

export default function SearchLayout({ children }: { children: React.ReactNode }) {
  return children;
}
