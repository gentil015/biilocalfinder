import { PricesView } from '@/components/price-guide';
import { guidePrices, pricesMetadata } from '@/lib/price-guide';

export const revalidate = 300;

export const generateMetadata = () => pricesMetadata('rw');

export default async function KinyarwandaPricesPage() {
  return <PricesView prices={await guidePrices()} />;
}
