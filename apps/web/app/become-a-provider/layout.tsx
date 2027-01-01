import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Become a service provider in Rwanda',
  description:
    'List your services for free on BII LocalFinder. Clients in Rwanda find you, send you their jobs, and pay you directly.',
  // Visitors are sent on to /join, so that is the page to show in search results.
  path: '/join',
});

export default function BecomeAProviderLayout({ children }: { children: React.ReactNode }) {
  return children;
}
