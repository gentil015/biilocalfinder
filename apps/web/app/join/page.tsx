import { JoinForm } from '@/components/join-form';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Offer your services in Rwanda, free',
  description: 'Put your work online in a few minutes. Add your service, price, city and photos. Clients in Rwanda find you and pay you directly.',
  path: '/join',
});

export default function JoinPage() {
  return <JoinForm />;
}
