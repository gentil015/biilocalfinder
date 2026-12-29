import { PromiseView } from '@/components/promise';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Isezerano rya BII: ubufasha iyo umurimo utagenze neza',
  description: 'Utanga serivisi ntiyaje, yahagaritse umurimo cyangwa yawukoze nabi? Tubwire mu minsi 7, tugufashe kubona undi mu Rwanda, ku buntu.',
  path: '/promise',
  language: 'rw',
});

export default function KinyarwandaPromisePage() {
  return <PromiseView />;
}
