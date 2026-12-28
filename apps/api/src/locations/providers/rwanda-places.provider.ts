import { Injectable } from '@nestjs/common';
import { RWANDA_DISTRICTS } from '../rwanda-places.data';
import { GeocodeResult, MapProvider } from '../map-provider.interface';

interface Place extends GeocodeResult {
  words: string[];
  /** Words that say where it lies, such as the district. */
  around: string[];
  /** Lower comes first when the name alone does not decide. */
  order: number;
}

const KIGALI = { latitude: -1.9441, longitude: 30.0619 };

/** Names people still use for these towns. */
const OLD_NAMES: Record<string, string> = {
  Butare: 'Huye',
  Gisenyi: 'Rubavu',
  Ruhengeri: 'Musanze',
  Gitarama: 'Muhanga',
  Kibuye: 'Karongi',
  Cyangugu: 'Rusizi',
  Kamembe: 'Rusizi',
  Kibungo: 'Ngoma',
  Byumba: 'Gicumbi',
  Gikongoro: 'Nyamagabe',
  Nyamata: 'Bugesera',
};

/** Well-known spots that are not an official area, and the area they lie in. */
const SPOTS: Record<string, string> = {
  Giporoso: 'Remera',
  Kisimenti: 'Remera',
  Sonatube: 'Kicukiro',
  Rebero: 'Nyarurama',
  Batsinda: 'Kagugu',
  Zindiro: 'Bumbogo',
};

// "in", "near", "sector" and so on say nothing about which place is meant.
const EMPTY_WORDS = new Set(['rwanda', 'city', 'town', 'district', 'sector', 'cell', 'umujyi', 'wa', 'akarere', 'ka', 'umurenge', 'akagari', 'mu', 'i', 'in', 'near', 'at', 'the', 'area']);

/** Kinyarwanda speakers write r and l for the same sound, so both count as r. */
const wordsOf = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word && !EMPTY_WORDS.has(word))
    .map((word) => word.replace(/l/g, 'r'));

const PLACES = allPlaces();

/** Finds places in Rwanda from a list we hold, so it needs no key and is never down. */
@Injectable()
export class RwandaPlacesProvider implements MapProvider {
  async geocode(query: string): Promise<GeocodeResult[]> {
    const exact = PLACES.find((place) => place.label.toLowerCase() === query.trim().toLowerCase());
    if (exact) return [answer(exact)];
    const typed = wordsOf(query.slice(0, 200));
    if (!typed.length) return [];
    const found = best(typed, (word, name) => word === name);
    if (found.length) return found;
    const begun = best(typed, (word, name) => word.length >= 3 && name.startsWith(word));
    return begun.length ? begun : best(typed, oneLetterOff);
  }

  async reverseGeocode(lat: number, lng: number): Promise<GeocodeResult | null> {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    const distance = (place: Place) => Math.hypot(place.latitude - lat, place.longitude - lng);
    return answer(PLACES.reduce((near, place) => (distance(place) < distance(near) ? place : near)));
  }
}

function best(typed: string[], same: (word: string, name: string) => boolean): GeocodeResult[] {
  const scored = PLACES.flatMap((place) => {
    const left = [...typed];
    for (const name of place.words) {
      const at = left.findIndex((word) => same(word, name));
      if (at < 0) return [];
      left.splice(at, 1);
    }
    // "Remera, Kigali" means the one in Kigali, and Remera rather than Kigali.
    return [{ place, score: place.words.length + left.filter((word) => place.around.includes(word)).length }];
  });
  const top = Math.max(0, ...scored.map(({ score }) => score));
  const seen = new Set<string>();
  return scored
    .filter(({ score }) => score === top)
    .sort((a, b) => a.place.order - b.place.order)
    .filter(({ place }) => !seen.has(place.label) && seen.add(place.label))
    .slice(0, 5)
    .map(({ place }) => answer(place));
}

/** One letter more, less or different, in a word long enough to be sure. */
function oneLetterOff(word: string, name: string): boolean {
  if (word.length < 5 || Math.abs(word.length - name.length) > 1) return false;
  let start = 0;
  while (start < word.length && word[start] === name[start]) start++;
  const [a, b] = [word.slice(start), name.slice(start)];
  return a.slice(1) === b || a === b.slice(1) || a.slice(1) === b.slice(1);
}

function answer({ label, latitude, longitude, city, country }: Place): GeocodeResult {
  return { label, latitude, longitude, city, country };
}

function allPlaces(): Place[] {
  const places: Place[] = [];
  const add = (name: string, [latitude, longitude]: number[], city: string, around: string[], order: number, label = `${name}, ${city}`) =>
    places.push({ label, latitude, longitude, city, country: 'Rwanda', words: wordsOf(name), around: wordsOf(around.join(' ')), order });

  add('Kigali', [KIGALI.latitude, KIGALI.longitude], 'Kigali', [], 0, 'Kigali, Rwanda');
  for (const { name: district, inKigali, town, sectors, cells } of RWANDA_DISTRICTS) {
    const city = inKigali ? 'Kigali' : district;
    add(district, town, city, inKigali ? ['Kigali'] : [], 1, inKigali ? undefined : `${district}, Rwanda`);
    for (const [name, point] of read(sectors)) {
      // One sector has the same name as the city.
      const label = name === city && inKigali ? `${name} sector, ${district}` : undefined;
      add(name, point, city, [district, city], inKigali ? 2 : 4, label);
    }
    for (const [name, point] of read(cells ?? '')) add(name, point, city, [district, city], 3);
  }
  for (const [name, now] of Object.entries({ ...OLD_NAMES, ...SPOTS })) {
    const area = places.filter((place) => place.words.join(' ') === wordsOf(now).join(' ')).sort((a, b) => a.order - b.order)[0];
    add(name, [area.latitude, area.longitude], area.city!, [area.city!, now], 1);
  }
  return places;
}

function* read(list: string): Generator<[string, [number, number]]> {
  for (const entry of list.split(';').filter(Boolean)) {
    const parts = entry.split(' ');
    const [latitude, longitude] = parts.splice(-2).map(Number);
    yield [parts.join(' '), [latitude, longitude]];
  }
}
