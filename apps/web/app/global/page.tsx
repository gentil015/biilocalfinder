import type { Metadata } from 'next';
import { GlobalView } from '@/components/global-view';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Outside Rwanda',
  description: 'BII LocalFinder works in Rwanda today. Join the list to hear when your area opens.',
};

export default function GlobalPage() {
  return <GlobalView showCountries={process.env.NEXT_PUBLIC_FEATURE_GLOBAL_LANDING === 'true'} />;
}
