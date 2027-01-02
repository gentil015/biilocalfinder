import { SearchResults, type FirstResults } from '@/components/search-results';
import { readPublic } from '@/lib/home-data';

type Query = Record<string, string | string[] | undefined>;

/**
 * The first list for this address, around the place if one is given. A sentence
 * has to be understood first, so for that one the browser asks.
 */
async function firstResults(query: Query): Promise<FirstResults | null> {
  const value = (key: string) => (typeof query[key] === 'string' ? (query[key] as string).trim() : '');
  if (value('ai') === '1') return null;
  const params = new URLSearchParams({ countryCode: 'RW', sort: value('sort') || 'recommended', limit: '20' });
  for (const key of ['q', 'serviceId', 'categoryId', 'minRating', 'maxPrice']) if (value(key)) params.set(key, value(key));
  for (const key of ['verifiedOnly', 'availableNow']) if (value(key) === '1') params.set(key, 'true');
  const place = value('location');
  let center: FirstResults['center'];
  if (place) {
    const found = await readPublic<{ latitude: number; longitude: number; label: string }[]>(`/locations/search?q=${encodeURIComponent(place)}`, 1500);
    if (!found?.[0]) return null;
    center = { text: place, lat: found[0].latitude, lng: found[0].longitude, label: found[0].label };
    params.set('lat', String(center.lat));
    params.set('lng', String(center.lng));
    params.set('radiusKm', '25');
  }
  const list = await readPublic<Pick<FirstResults, 'items' | 'total' | 'trades'>>(`/search/providers?${params}`, 1500);
  return list && { ...list, center };
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<Query> }) {
  return <SearchResults initial={await firstResults(await searchParams)} />;
}
