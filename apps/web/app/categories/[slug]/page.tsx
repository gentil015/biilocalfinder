import { ServiceRoute, serviceMetadata } from '@/components/service-route';

export const revalidate = 600;

type Props = { params: Promise<{ slug: string }> };

export const generateMetadata = async ({ params }: Props) => serviceMetadata((await params).slug, 'en');

export default async function ServicePage({ params }: Props) {
  return <ServiceRoute slug={(await params).slug} language="en" />;
}
