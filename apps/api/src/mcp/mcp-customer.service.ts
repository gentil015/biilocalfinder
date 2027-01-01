import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AiSafetyService } from '../ai/safety/ai-safety.service';
import { BookingsService } from '../bookings/bookings.service';
import { AuditLogService } from '../common/services/audit-log.service';
import { emailWebBaseUrl } from '../common/utils/email-web-url';
import { QuotesService } from '../quotes/quotes.service';
import { ACCEPTING_STATUSES, ServiceRequestsService } from '../service-requests/service-requests.service';
import { ProvidersService } from '../providers/providers.service';
import type { AssistantAccess } from './oauth/oauth.service';

const OVER = ['COMPLETED', 'CANCELLED'];

/** In words, so an assistant does not have to guess what a status means. */
const MEANING: Record<string, string> = {
  REQUESTED: 'Waiting for the provider.',
  QUOTED: 'The provider sent a price.',
  NEGOTIATING: 'The price is being discussed.',
  ACCEPTED: 'The price was accepted. The provider still has to confirm the job.',
  CONFIRMED: 'The job is confirmed.',
  IN_PROGRESS: 'The provider started the work.',
  COMPLETED: 'The work is finished.',
  CANCELLED: 'The job was cancelled.',
};

/**
 * The bookings of the signed-in customer. The customer always comes from the
 * key, never from an argument, and only what they ordered as a client is shown.
 */
@Injectable()
export class McpCustomerService {
  constructor(
    private bookings: BookingsService,
    private providers: ProvidersService,
    private requests: ServiceRequestsService,
    private quotes: QuotesService,
    private safety: AiSafetyService,
    private audit: AuditLogService,
  ) {}

  async list(access: AssistantAccess, { show, page, limit }: { show: 'open' | 'finished' | 'all'; page: number; limit: number }) {
    const all: any[] = await this.bookings.findMine(access.userId, 'CLIENT');
    const wanted = show === 'all' ? all : all.filter((booking) => OVER.includes(booking.status) === (show === 'finished'));
    await this.note(access, 'list');
    return {
      total: wanted.length,
      page,
      has_more: page * limit < wanted.length,
      bookings: wanted.slice((page - 1) * limit, page * limit).map((booking) => this.card(booking)),
    };
  }

  async details(access: AssistantAccess, id: string) {
    const booking = await this.mine(access, id);
    await this.note(access, 'details', id);
    return {
      ...this.card(booking),
      description: this.words(booking.serviceRequest?.description, 800),
      booked_on: booking.createdAt,
      payment: 'The client pays the provider directly.',
      done_by: booking.doneBy ? { provider_id: booking.doneBy.id, name: this.words(booking.doneBy.businessName, 120) } : null,
      history: (booking.statusHistory ?? []).slice(-10).map((step: any) => ({ status: step.toStatus, at: step.createdAt })),
    };
  }

  async status(access: AssistantAccess, id: string) {
    const booking = await this.mine(access, id);
    await this.note(access, 'status', id);
    return {
      booking_id: booking.id,
      status: booking.status,
      meaning: MEANING[booking.status] ?? null,
      scheduled_at: booking.scheduledAt,
      provider_on_the_way_since: booking.onTheWayAt ?? null,
      provider_arrived_at: booking.arrivedAt ?? null,
      booking_url: this.url(booking.id),
    };
  }

  /** Requests without a booking yet. The link is the only way to accept: that stays in the customer's own hands. */
  async priceRequests(access: AssistantAccess) {
    const [requests, offers] = await Promise.all([
      this.requests.findMine(access.userId).catch((error) => {
        if (error instanceof ForbiddenException) return [];
        throw error;
      }) as Promise<any[]>,
      this.quotes.openForClient(access.userId),
    ]);
    await this.note(access, 'price_requests');
    return {
      requests: requests
        .filter((request) => ACCEPTING_STATUSES.includes(request.status))
        .slice(0, 20)
        .map((request) => ({
          request_id: request.id,
          job: this.words(request.title, 160),
          service: request.service?.name ?? null,
          provider: this.words(request.provider?.businessName, 120),
          wanted_day: request.preferredDate?.toISOString().slice(0, 10) ?? null,
          sent_at: request.createdAt,
          request_url: this.requestUrl(request.id),
          offers: offers
            .filter((offer) => offer.requestId === request.id)
            .map((offer) => ({
              provider: this.words(offer.providerName, 120),
              price: offer.price,
              currency: offer.currency,
              proposed_date: offer.proposedDate,
              duration: this.words(offer.estimatedDuration, 60),
              provider_text: this.words(offer.description, 400),
              included: offer.includedItems.map((item) => this.words(item, 100)).filter(Boolean),
              not_included: offer.excludedItems.map((item) => this.words(item, 100)).filter(Boolean),
              waiting_for_provider: offer.state === 'ASKED',
              accept_on_website_url: this.requestUrl(request.id),
            })),
        })),
    };
  }

  /** The rule of the website decides: only while a job with an accepted price is open. */
  async contact(access: AssistantAccess, providerId: string) {
    const contact = await this.providers.getContactForViewer(providerId, access.userId);
    await this.note(access, 'contact', providerId);
    return { provider_id: providerId, phone: contact.phone, email: contact.email };
  }

  /** Also for cancelling: the same check decides whose booking it is. */
  async mine(access: AssistantAccess, id: string): Promise<any> {
    const booking = await this.bookings.findOne(id, access.userId).catch((error) => {
      // The same answer for another person's booking as for none at all.
      if (error instanceof ForbiddenException) throw new NotFoundException('Booking not found');
      throw error;
    });
    if (booking.viewerRole !== 'CLIENT') throw new NotFoundException('Booking not found');
    return booking;
  }

  private card(booking: any) {
    return {
      booking_id: booking.id,
      job: this.words(booking.serviceRequest?.title, 160),
      service: booking.serviceRequest?.service?.name ?? null,
      provider_id: booking.provider?.id ?? booking.providerId,
      provider: this.words(booking.provider?.businessName, 120),
      status: booking.status,
      meaning: MEANING[booking.status] ?? null,
      scheduled_at: booking.scheduledAt,
      agreed_price: Number(booking.agreedPrice),
      currency: booking.currency,
      booking_url: this.url(booking.id),
    };
  }

  /** So that a customer who asks can be told what an assistant looked at. */
  private note(access: AssistantAccess, what: string, id?: string) {
    return this.audit.log(access.userId, 'assistant.read', 'AssistantConnection', access.connectionId, { what, ...(id ? { id } : {}) });
  }

  private requestUrl = (id: string) => `${emailWebBaseUrl()}/requests/${id}`;

  private url = (id: string) => `${emailWebBaseUrl()}/bookings/${id}`;

  private words(value: unknown, max: number): string | null {
    const text = this.safety.sanitizeMarketplaceText(value, max);
    return !text || this.safety.detectInjection(text) ? null : text;
  }
}
