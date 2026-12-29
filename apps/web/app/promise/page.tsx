import { PromiseView } from '@/components/promise';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'The BII Promise: help when a job goes wrong',
  description: 'The provider did not come, cancelled or did bad work? Tell us within 7 days and we help you find another provider in Rwanda, for free.',
  path: '/promise',
  language: 'en',
});

export default function PromisePage() {
  return <PromiseView />;
}
