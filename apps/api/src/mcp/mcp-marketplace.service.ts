import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AiSafetyService } from '../ai/safety/ai-safety.service';
import { AvailabilityService } from '../availability/availability.service';
import type { AvailabilitySummary } from '../availability/availability-summary';
import { kigaliToday } from '../common/kigali-day';
import { emailWebBaseUrl } from '../common/utils/email-web-url';
import { visibleProvider } from '../common/visible-provider';
import { MAP_PROVIDER, MapProvider } from '../locations/map-provider.interface';
import { PrismaService } from '../prisma/prisma.service';
import { ProvidersService } from '../providers/providers.service';
import { PROVIDER_SEARCH_SERVICE, ProviderSearchResultItem, ProviderSearchService } from '../search/provider-search.interface';
import type { SortOption } from '../search/dto/search-providers.dto';
import { ServiceOfferingsService } from '../service-offerings/service-offerings.service';
import { ServicesService } from '../services/services.service';

export const MAX_COMPARE = 3;
const DAYS_AHEAD = 365;

export interface ProviderQuery {
  query?: string;
  service_id?: string;
  place?: string;
  latitude?: number;
  longitude?: number;
  radius_km: number;
  available_now?: boolean;
  available_on?: string;
  verified_only?: boolean;
  max_price?: number;
  min_rating?: number;
  sort?: SortOption;
  page: number;
  limit: number;
}

type Point = { label: string; latitude: number; longitude: number };

/** Midday, so the day is the same in Kigali and on a server in UTC. */
const middayOf = (date: string) => new Date(`${date}T12:00:00.000Z`);

const openOn = (summary?: AvailabilitySummary | null): 'open' | 'closed' | 'not_shared' =>
  !summary || (!summary.paused && !summary.hoursShared) ? 'not_shared' : summary.availableToday ? 'open' : 'closed';

/** Marketplace answers in the shape an assistant reads. All rules stay in the services it calls. */
@Injectable()
export class McpMarketplaceService {
  constructor(
    private prisma: PrismaService,
    private services: ServicesService,
    private providers: ProvidersService,
    private offerings: ServiceOfferingsService,
    private availabilityService: AvailabilityService,
    private safety: AiSafetyService,
    @Inject(PROVIDER_SEARCH_SERVICE) private search: ProviderSearchService,
    @Inject(MAP_PROVIDER) private map: MapProvider,
  ) {}

  async searchServices({ query, limit }: { query?: string; limit: number }) {
    const { items, total } = await this.services.search({ q: query, limit });
    return {
      total,
      services: items.map((service) => ({
        service_id: service.id,
        name: service.name,
        category: service.category?.name ?? null,
        providers: service.providerCount,
        lowest_listed_price: service.startingPrice === null ? null : Number(service.startingPrice),
        currency: service.currency,
      })),
    };
  }

  async searchProviders(query: ProviderQuery) {
    if (!query.query && !query.service_id && !query.place) {
      throw new BadRequestException('Say at least what is needed (query or service_id) or where (place).');
    }
    return this.find(query, query.place ? await this.pointOf(query.place) : undefined);
  }

  async findNearby(query: ProviderQuery) {
    const shared = query.latitude !== undefined && query.longitude !== undefined;
    if (!shared && !query.place) throw new BadRequestException('Give a place, or both latitude and longitude.');
    const point = shared
      ? { label: 'the shared position', latitude: query.latitude!, longitude: query.longitude! }
      : await this.pointOf(query.place!);
    return this.find({ ...query, sort: 'nearest' }, point);
  }

  async providerDetails(providerId: string) {
    const profile: any = await this.providers.getPublicProfile(providerId);
    return {
      provider_id: profile.id,
      name: this.name(profile.businessName),
      profile_url: this.profileUrl(profile.id),
      type: profile.providerType ?? null,
      provider_text: this.theirWords(profile.description || profile.bio, 800),
      city: profile.location?.city ?? null,
      areas: (profile.serviceAreas ?? []).slice(0, 10).map((area: any) => this.name(area.label)),
      services: (profile.services ?? []).slice(0, 12).map((offering: any) => this.name(offering.title || offering.service?.name)),
      years_of_experience: profile.yearsOfExperience ?? null,
      ...this.trust(profile),
      rating: profile.reviewCount ? Number(profile.rating) : null,
      reviews: profile.reviewCount ?? 0,
      finished_jobs: profile.completedJobCount ?? 0,
      latest_reviews: (profile.reviews ?? []).slice(0, 3).map((review: any) => ({
        rating: review.rating,
        client_text: this.theirWords(review.comment, 300),
      })),
      next_open_day: profile.availability?.nextAvailableDate ?? null,
      working_days_shared: !!profile.availability?.hoursShared,
    };
  }

  async providerServices(providerId: string) {
    await this.assertVisible(providerId);
    const items: any[] = await this.offerings.listPublic({ providerId, limit: 30 });
    return {
      provider_id: providerId,
      services: items.map((offering) => ({
        offering_id: offering.id,
        service_id: offering.serviceId,
        name: this.name(offering.title || offering.service?.name),
        service: offering.service?.name ?? null,
        provider_text: this.theirWords(offering.description, 300),
        listed_price: offering.basePrice == null ? null : Number(offering.basePrice),
        currency: offering.basePrice == null ? null : offering.currency,
        price_type: offering.basePrice == null ? null : offering.priceType,
        duration: offering.duration ? this.theirWords(offering.duration, 60) : null,
      })),
    };
  }

  async compare(providerIds: string[]) {
    const rows: any[] = await this.providers.compare(providerIds);
    return {
      providers: rows.map((row) => ({
        provider_id: row.id,
        name: this.name(row.businessName),
        profile_url: this.profileUrl(row.id),
        city: row.city,
        rating: row.reviewCount ? row.rating : null,
        reviews: row.reviewCount,
        finished_jobs: row.completedJobCount ?? 0,
        years_of_experience: row.yearsOfExperience ?? null,
        ...this.trust(row),
        lowest_listed_price: row.startingPrice,
        currency: row.startingPrice === null ? null : row.currency,
        next_open_day: row.availability?.nextAvailableDate ?? null,
        working_days_shared: !!row.availability?.hoursShared,
      })),
    };
  }

  async availabilityOn(providerId: string, date: string) {
    this.assertSoon(date);
    await this.assertVisible(providerId);
    const summary = await this.availabilityService.summaryForProvider(providerId, middayOf(date));
    return {
      provider_id: providerId,
      date,
      status: openOn(summary),
      hours: summary.todayHours,
      paused: summary.paused,
      next_open_day: summary.nextAvailableDate,
      note: 'Shared working days only. Nothing is reserved; the provider confirms the time.',
    };
  }

  async availability(providerId: string) {
    await this.assertVisible(providerId);
    const summary = await this.availabilityService.summaryForProvider(providerId, middayOf(kigaliToday()));
    return {
      provider_id: providerId,
      working_days_shared: summary.hoursShared,
      weekly_hours: summary.hoursShared ? summary.weekly.map(({ day, hours }) => ({ day, hours })) : null,
      paused: summary.paused,
      open_today: openOn(summary),
      next_open_day: summary.nextAvailableDate,
      note: 'Shared working days only. Nothing is reserved; the provider confirms the time.',
    };
  }

  information() {
    const site = emailWebBaseUrl();
    return {
      what: 'A marketplace where people in Rwanda find local service providers, ask for prices and book.',
      where: 'Rwanda',
      cost_for_clients: 'Free. Asking for a price is free too.',
      how_booking_works: [
        'The client describes the job, the place and the day. It goes to one chosen provider or to several.',
        'Providers answer with a price. Nothing is booked yet.',
        'The client accepts one price. That makes the booking, and both sides get each other’s phone number.',
      ],
      payment: 'The client pays the provider directly. BII LocalFinder does not take or hold the money for the job.',
      identity_check: 'identity_checked means that the team checked a document, and team_badge that the team gave this provider a badge. Neither is a promise about the quality of the work.',
      search_order: 'By how well a provider fits, distance, rating, experience and checks. Nobody can pay for a better place here. On the website and in the app, a paid plan can give one.',
      when_a_job_goes_wrong: 'For a job booked on BII LocalFinder, tell the team within 7 days. They help to find another provider for free. It is not a refund.',
      languages: ['Kinyarwanda', 'English', 'French', 'Swahili', 'Spanish'],
      links: {
        ask_for_a_price: `${site}/requests/new`,
        search: `${site}/search`,
        help_when_a_job_goes_wrong: `${site}/promise`,
        help: `${site}/assistant`,
        use_in_ai_assistants: `${site}/ai-assistants`,
        terms: `${site}/terms`,
        privacy: `${site}/privacy`,
      },
    };
  }

  private async find(query: ProviderQuery, point?: Point) {
    if (query.available_on) this.assertSoon(query.available_on);
    const result = await this.search.search({
      q: query.query,
      serviceId: query.service_id,
      ...(point ? { lat: point.latitude, lng: point.longitude, radiusKm: query.radius_km } : {}),
      availableNow: query.available_now,
      verifiedOnly: query.verified_only,
      maxPrice: query.max_price,
      minRating: query.min_rating,
      sort: query.sort === 'nearest' && !point ? 'recommended' : query.sort ?? 'recommended',
      page: query.page,
      limit: query.limit,
      countryCode: 'RW',
    }, { ignorePlans: true });
    const date = query.available_on ?? kigaliToday();
    const days = await this.availabilityService.summariesForProviders(result.items.map((item) => item.id), middayOf(date));
    const providers = result.items
      .map((item) => this.card(item, date, days.get(item.id)))
      .filter((card) => !query.available_on || card.on_date.status !== 'closed');
    return {
      total: result.total,
      page: result.page,
      has_more: result.page * result.limit < result.total,
      ...(point ? { around: point.label, radius_km: query.radius_km } : {}),
      // The total is counted before closed days are left out, and must not promise more than it can.
      ...(query.available_on ? { left_out_closed_that_day: result.items.length - providers.length } : {}),
      providers,
      ...(providers.length ? {} : { ask_everyone_url: `${emailWebBaseUrl()}/requests/new` }),
    };
  }

  private card(item: ProviderSearchResultItem, date: string, summary?: AvailabilitySummary) {
    return {
      provider_id: item.id,
      name: this.name(item.businessName),
      profile_url: this.profileUrl(item.id),
      services: item.serviceNames,
      provider_text: this.theirWords(item.description || item.bio, 200),
      distance_km: item.distanceKm === null ? null : Math.round(item.distanceKm * 10) / 10,
      // Most providers never drew their area, so "no" is not something we know.
      serves_this_place: item.servesArea || null,
      rating: item.reviewCount ? item.rating : null,
      reviews: item.reviewCount,
      years_of_experience: item.yearsOfExperience,
      ...this.trust(item),
      lowest_listed_price: item.startingPrice,
      currency: item.startingPrice === null ? null : item.currency,
      on_date: { date, status: openOn(summary) },
      next_open_day: summary?.nextAvailableDate ?? null,
    };
  }

  private async pointOf(place: string): Promise<Point> {
    const [found] = await this.map.geocode(place);
    if (!found) throw new NotFoundException(`No place in Rwanda was found for "${place}". Try the name of a town, district or sector.`);
    return found;
  }

  private assertSoon(date: string) {
    const last = new Date(Date.now() + DAYS_AHEAD * 24 * 60 * 60_000).toISOString().slice(0, 10);
    if (date < kigaliToday() || date > last) throw new BadRequestException(`The day must be from ${kigaliToday()} to ${last}.`);
  }

  /** The schedule and the offers have no such check of their own for a hidden provider. */
  private async assertVisible(providerId: string) {
    const found = await this.prisma.provider.findFirst({ where: { id: providerId, ...visibleProvider() }, select: { id: true } });
    if (!found) throw new NotFoundException('Provider not found');
  }

  /** Two different things: documents that were checked, and a badge the team gave. */
  private trust = (provider: { adminVerified?: boolean; verificationStatus?: string }) => ({
    identity_checked: provider.verificationStatus === 'VERIFIED',
    team_badge: !!provider.adminVerified,
  });

  private profileUrl = (providerId: string) => `${emailWebBaseUrl()}/providers/${providerId}`;

  private name = (value: unknown) => this.theirWords(value, 120) ?? '';

  /** Text from people: no phone numbers, emails or links, and nothing that talks to the assistant. */
  private theirWords(value: unknown, max: number): string | null {
    const text = this.safety.sanitizeMarketplaceText(value, max);
    return !text || this.safety.detectInjection(text) ? null : text;
  }
}
