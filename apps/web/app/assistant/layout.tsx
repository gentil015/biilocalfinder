import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Help with bookings, prices and providers',
  description: 'Ask how to find a provider in Rwanda, get a price, book a job or offer your services. Or reach the BII LocalFinder team by email or phone.',
  path: '/assistant',
});

export default function AssistantLayout({ children }: { children: React.ReactNode }) {
  return children;
}
