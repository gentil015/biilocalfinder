import { GlobalView } from '@/components/global-view';
import { pageMetadata } from '@/lib/seo';

export const revalidate = 3600;

export const metadata = pageMetadata({
  title: 'Outside Rwanda',
  description: 'BII LocalFinder works in Rwanda today. Join the list to hear when your area opens.',
  path: '/global',
});

export default function GlobalPage() {
  return <GlobalView showCountries={process.env.NEXT_PUBLIC_FEATURE_GLOBAL_LANDING === 'true'} />;
}
