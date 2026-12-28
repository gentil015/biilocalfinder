import { ServiceList } from '@/components/service-list';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'All services in Rwanda: home, events and technology',
  description:
    'Cleaners, plumbers, electricians, painters, photographers, caterers, DJs, live bands, MCs, decorators, event planners, software engineers, web and graphic designers, computer repairers, music producers, film makers, business advisors and accountants in Rwanda. Choose a service to see who does it and what they charge.',
  path: '/categories',
  language: 'en',
});

export default function CategoriesPage() {
  return <ServiceList />;
}
