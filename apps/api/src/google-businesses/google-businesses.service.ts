import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { haversineKm } from '../common/utils/geo';
import { withinRedisTime } from '../common/utils/within-redis-time';
import { RWANDA_DISTRICTS } from '../locations/rwanda-places.data';
import { PrismaService } from '../prisma/prisma.service';
import { jobsIn } from '../search/job-words';
import { GoogleBusinessesDto } from './google-businesses.dto';
import { GOOGLE_WORDS } from './trades';

const SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText';
/** All of these are in Google's "Pro" price. One more field, such as a phone number or a rating, makes every search dearer. */
const FIELDS = ['id', 'displayName', 'formattedAddress', 'googleMapsUri', 'businessStatus'].map((field) => `places.${field}`).join(',');
/** 31 days of this stay under the 5,000 searches a month that are free. */
const MOST_PER_DAY = 150;
const MOST_SHOWN = 6;
const KIGALI = { lat: -1.95, lng: 30.06 };
/** About 22 km each way. */
const AROUND = 0.2;

/** Google's code for a refusal, such as BILLING_DISABLED. Only the code: the rest can repeat parts of the request. */
async function reasonOf(res: Response): Promise<string> {
  const body = (await res.json().catch(() => null)) as { error?: { status?: unknown; details?: { reason?: unknown }[] } } | null;
  const codes = [body?.error?.status, ...(Array.isArray(body?.error?.details) ? body.error.details.map((detail) => detail?.reason) : [])];
  return codes.filter((code): code is string => typeof code === 'string' && /^[A-Z_]{3,60}$/.test(code)).join(' ') || 'without a reason';
}

export interface GoogleBusiness {
  id: string;
  name: string;
  address: string;
  url: string;
}

export interface FoundOnGoogle {
  items: GoogleBusiness[];
  /** Opens the same search in Google Maps. Free: it needs no key. Null when we cannot name the work. */
  mapsUrl: string | null;
}

interface Place {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  googleMapsUri?: string;
  businessStatus?: string;
}

const inRwanda = (lat: number, lng: number) => lat > -2.9 && lat < -1 && lng > 28.8 && lng < 31;

/** https://developers.google.com/maps/documentation/urls/get-started */
function mapsLink(words: string, { lat, lng }: typeof KIGALI): string {
  const far = ({ town }: (typeof RWANDA_DISTRICTS)[number]) => haversineKm(lat, lng, ...town);
  const district = RWANDA_DISTRICTS.reduce((nearest, next) => (far(next) < far(nearest) ? next : nearest));
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query: `${words} near ${district.inKigali ? 'Kigali' : district.name}, Rwanda` })}`;
}

/**
 * Businesses from Google Maps, for a search where we have few providers.
 * Google allows us to show them, but to keep only the id: nothing here is
 * stored or cached. Without GOOGLE_PLACES_API_KEY there is only the free link.
 */
@Injectable()
export class GoogleBusinessesService implements OnModuleDestroy {
  private readonly logger = new Logger(GoogleBusinessesService.name);
  private redis?: Redis;

  constructor(private prisma: PrismaService) {}

  onModuleDestroy() {
    this.redis?.disconnect();
  }

  async find(dto: GoogleBusinessesDto): Promise<FoundOnGoogle> {
    const words = await this.wordsFor(dto);
    if (!words) return { items: [], mapsUrl: null };
    // Two decimals is about a kilometre: Google does not learn the exact place.
    const center = dto.lat != null && dto.lng != null ? { lat: Number(dto.lat.toFixed(2)), lng: Number(dto.lng.toFixed(2)) } : KIGALI;
    if (!inRwanda(center.lat, center.lng)) return { items: [], mapsUrl: null };
    return { items: await this.list(words, center), mapsUrl: mapsLink(words, center) };
  }

  private async list(words: string, center: typeof KIGALI): Promise<GoogleBusiness[]> {
    const key = process.env.GOOGLE_PLACES_API_KEY?.trim();
    if (!key || !(await this.maySearch())) return [];
    const places = await this.ask(key, words, center);
    const found = places
      .filter((place) => (place.businessStatus ?? 'OPERATIONAL') === 'OPERATIONAL' && /\bRwanda\b/i.test(place.formattedAddress ?? ''))
      .filter((place) => place.id && place.displayName?.text && place.googleMapsUri?.startsWith('https://'))
      .map((place) => ({ id: place.id!, name: place.displayName!.text!, address: place.formattedAddress!, url: place.googleMapsUri! }));
    return (await this.withoutOurs(found)).slice(0, MOST_SHOWN);
  }

  /** The kind of work, in our own words. Null when the search names no work we know, such as a person's name. */
  private async wordsFor({ q, serviceId, categoryId }: GoogleBusinessesDto): Promise<string | null> {
    let slug: string | undefined;
    if (serviceId) slug = (await this.prisma.service.findUnique({ where: { id: serviceId }, select: { category: { select: { slug: true } } } }))?.category.slug;
    else if (categoryId) slug = (await this.prisma.serviceCategory.findUnique({ where: { id: categoryId }, select: { slug: true } }))?.slug;
    else if (q) slug = jobsIn(q)?.categories[0];
    return (slug && GOOGLE_WORDS[slug]) || null;
  }

  /** Counts this search. When the count cannot be read the answer is no: an open tap costs money. */
  private async maySearch(): Promise<boolean> {
    const url = process.env.REDIS_URL;
    if (!url) return false;
    try {
      this.redis ??= new Redis(url, { lazyConnect: true, maxRetriesPerRequest: 1 }).on('error', () => undefined);
      const redis = this.redis;
      const key = `google-places:${new Date().toISOString().slice(0, 10)}`;
      const answers = await withinRedisTime(() => redis.multi().incr(key).expire(key, 2 * 24 * 60 * 60).exec());
      const count = Number(answers?.[0]?.[1]);
      if (count === MOST_PER_DAY + 1) this.logger.warn('The Google searches of today are used up');
      return count >= 1 && count <= MOST_PER_DAY;
    } catch {
      return false;
    }
  }

  private async ask(key: string, words: string, { lat, lng }: typeof KIGALI): Promise<Place[]> {
    try {
      const res = await fetch(SEARCH_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': FIELDS },
        body: JSON.stringify({
          textQuery: words,
          regionCode: 'RW',
          languageCode: 'en',
          pageSize: 12,
          locationRestriction: {
            rectangle: { low: { latitude: lat - AROUND, longitude: lng - AROUND }, high: { latitude: lat + AROUND, longitude: lng + AROUND } },
          },
        }),
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) {
        this.logger.warn(`Google Places answered ${res.status} ${await reasonOf(res)}`);
        return [];
      }
      return ((await res.json()) as { places?: Place[] }).places ?? [];
    } catch (err) {
      this.logger.warn(`Google Places did not answer: ${(err as Error).name}`);
      return [];
    }
  }

  /** Someone who already has a page here is not shown as a stranger. */
  private async withoutOurs(found: GoogleBusiness[]): Promise<GoogleBusiness[]> {
    if (!found.length) return found;
    const ours = await this.prisma.provider.findMany({
      where: { OR: found.map(({ name }) => ({ businessName: { equals: name, mode: 'insensitive' as const } })) },
      select: { businessName: true },
    });
    const names = new Set(ours.map(({ businessName }) => businessName?.toLowerCase()));
    return found.filter(({ name }) => !names.has(name.toLowerCase()));
  }
}
