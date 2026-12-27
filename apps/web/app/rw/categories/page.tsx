import { ServiceList } from '@/components/service-list';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Serivisi zose mu Rwanda: imirimo yo mu rugo n’ibirori',
  description:
    'Abakora isuku, amazi, amashanyarazi, amarangi, abafotora, abategura amafunguro, aba DJ, abataka n’abategura ibirori. Hitamo serivisi urebe abayikora n’ibiciro.',
  path: '/categories',
  language: 'rw',
});

export default function KinyarwandaCategoriesPage() {
  return <ServiceList />;
}
