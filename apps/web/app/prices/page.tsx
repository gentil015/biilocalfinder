import { PricesView } from '@/components/price-guide';
import { guidePrices, pricesMetadata } from '@/lib/price-guide';

export const revalidate = 300;

export const generateMetadata = () => pricesMetadata('en');

export default async function PricesPage() {
  return <PricesView prices={await guidePrices()} />;
}
