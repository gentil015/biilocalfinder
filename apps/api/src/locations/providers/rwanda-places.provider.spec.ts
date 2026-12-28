import { RWANDA_DISTRICTS } from '../rwanda-places.data';
import { RwandaPlacesProvider } from './rwanda-places.provider';

describe('RwandaPlacesProvider', () => {
  const places = new RwandaPlacesProvider();
  const first = async (query: string) => (await places.geocode(query))[0]?.label;

  it.each([
    ['Kigali', 'Kigali, Rwanda'],
    ['Remera, Kigali', 'Remera, Kigali'],
    ['Remera', 'Remera, Kigali'],
    ['kimironko', 'Kimironko, Kigali'],
    ['Kimilonko', 'Kimironko, Kigali'],
    ['Kimironco', 'Kimironko, Kigali'],
    ['Kacyiru, Gasabo', 'Kacyiru, Kigali'],
    ['Nyarutarama', 'Nyarutarama, Kigali'],
    ['Kisimenti', 'Kisimenti, Kigali'],
    ['Gasabo', 'Gasabo, Kigali'],
    ['Umujyi wa Kigali', 'Kigali, Rwanda'],
    ['KG 11 Ave, Kigali', 'Kigali, Rwanda'],
    ['Musanze', 'Musanze, Rwanda'],
    ['Kinigi, Musanze', 'Kinigi, Musanze'],
    ['Huye', 'Huye, Rwanda'],
    ['Butare', 'Butare, Huye'],
    ['Nyanza', 'Nyanza, Rwanda'],
    ['Nyanza, Kigali', 'Nyanza, Kigali'],
    ['Nyagat', 'Nyagatare, Rwanda'],
  ])('finds %s', async (query, label) => {
    expect(await first(query)).toBe(label);
  });

  it('tells the city of Kigali from the sector of the same name', async () => {
    const labels = (await places.geocode('Kigali')).map((place) => place.label);
    expect(labels).toEqual(['Kigali, Rwanda', 'Kigali sector, Nyarugenge']);
    expect(await first('Kigali sector, Nyarugenge')).toBe('Kigali sector, Nyarugenge');
  });

  it('offers each place of the same name', async () => {
    const labels = (await places.geocode('Remera')).map((place) => place.label);
    expect(labels.length).toBeGreaterThan(1);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it.each(['', '  ', 'Rwanda', 'Paris', 'xx', '???'])('finds nothing for "%s"', async (query) => {
    expect(await places.geocode(query)).toEqual([]);
  });

  it('knows every district and sector, all inside Rwanda', async () => {
    expect(RWANDA_DISTRICTS).toHaveLength(30);
    const sectors = RWANDA_DISTRICTS.flatMap(({ name, sectors }) => sectors.split(';').map((entry) => [entry.split(' ').slice(0, -2).join(' '), name]));
    expect(sectors).toHaveLength(416);
    for (const [sector, district] of sectors) {
      // Someone who writes "Kigali, Nyarugenge" means the district, not the sector named Kigali.
      if (sector === 'Kigali') continue;
      const [place] = await places.geocode(`${sector}, ${district}`);
      expect([sector, district, place?.label.startsWith(`${sector}, `)]).toEqual([sector, district, true]);
      expect(place.latitude).toBeGreaterThan(-2.85);
      expect(place.latitude).toBeLessThan(-1.04);
      expect(place.longitude).toBeGreaterThan(28.85);
      expect(place.longitude).toBeLessThan(30.9);
    }
  });

  it('names the area of a point', async () => {
    expect((await places.reverseGeocode(-1.9441, 30.0619))?.city).toBe('Kigali');
  });
});
