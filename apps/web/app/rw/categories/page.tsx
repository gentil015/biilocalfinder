import { ServiceList } from '@/components/service-list';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Serivisi zose mu Rwanda: imirimo yo mu rugo n’ibirori',
  description:
    'Abakora isuku, amazi, amashanyarazi, amarangi, abafotora, abategura amafunguro, aba DJ, abataka, abategura ibirori, ababyinnyi gakondo, abashoferi, abadozi, abubatsi n’abavuzi b’amatungo. Hitamo serivisi urebe abayikora n’ibiciro.',
  path: '/categories',
  language: 'rw',
});

export default function KinyarwandaCategoriesPage() {
  return <ServiceList />;
}
