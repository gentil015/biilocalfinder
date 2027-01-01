import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AssistantDraft, Prisma } from '@prisma/client';
import { BookingStateMachine } from '../bookings/booking-state-machine';
import { BookingsService } from '../bookings/bookings.service';
import { AuditLogService } from '../common/services/audit-log.service';
import { emailWebBaseUrl } from '../common/utils/email-web-url';
import { PrismaService } from '../prisma/prisma.service';
import { ACCEPTING_STATUSES, ServiceRequestsService } from '../service-requests/service-requests.service';
import { McpCustomerService } from './mcp-customer.service';
import { McpMarketplaceService } from './mcp-marketplace.service';
import type { AssistantAccess } from './oauth/oauth.service';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const DRAFT_LIFE = 15 * MINUTE;
/** Each one reaches a real provider. A person rarely needs more in a day; a confused assistant might. */
const REQUESTS_A_DAY = 10;
const DRAFTS_AN_HOUR = 40;
const SAME_JOB = 3 * DAY;

type Kind = 'REQUEST' | 'CANCEL_REQUEST' | 'CANCEL_BOOKING';
type RequestPayload = { offeringId: string; description: string; place: string; date: string; time?: string; budgetMax?: number };

export interface RequestArgs {
  offering_id: string;
  description: string;
  place: string;
  date: string;
  time?: string;
  budget_max?: number;
}

/**
 * Changes for the signed-in customer, always in two steps: the first saves the
 * change and shows it, the second does exactly what was saved, once. All rules
 * of the marketplace and all messages come from the services the website uses.
 */
@Injectable()
export class McpActionsService {
  constructor(
    private prisma: PrismaService,
    private market: McpMarketplaceService,
    private customer: McpCustomerService,
    private requests: ServiceRequestsService,
    private bookings: BookingsService,
    private states: BookingStateMachine,
    private audit: AuditLogService,
  ) {}

  async prepareRequest(access: AssistantAccess, args: RequestArgs) {
    const offering = await this.prisma.serviceOffering.findFirst({
      where: { id: args.offering_id, isActive: true },
      select: { id: true, providerId: true, serviceId: true },
    });
    if (!offering) throw new NotFoundException('This service is not offered any more.');
    if (!(await this.prisma.clientProfile.findUnique({ where: { userId: access.userId }, select: { id: true } }))) {
      throw new ForbiddenException('This account cannot ask for services yet. Ask for a first price on the website.');
    }
    // Also refuses a hidden provider and a day that is past or too far away.
    const day = await this.market.availabilityOn(offering.providerId, args.date);
    if (day.status === 'closed') {
      throw new BadRequestException(
        `The provider does not work on ${args.date}.${day.next_open_day ? ` Their next open day from then is ${day.next_open_day}.` : ''}`,
      );
    }
    const shown = (await this.market.providerServices(offering.providerId)).services.find((one) => one.offering_id === offering.id);
    const provider = (await this.market.providerDetails(offering.providerId)).name;
    if (!shown) throw new NotFoundException('This service is not offered any more.');
    await this.assertNotAsked(this.prisma, access.userId, offering);

    const payload: RequestPayload = {
      offeringId: offering.id,
      description: args.description,
      place: args.place,
      date: args.date,
      time: args.time,
      budgetMax: args.budget_max,
    };
    const draft = await this.save(access, 'REQUEST', offering.id, payload);
    return {
      ...draft,
      sent: false,
      details: {
        provider,
        profile_url: `${emailWebBaseUrl()}/providers/${offering.providerId}`,
        service: shown.name || shown.service,
        listed_price: shown.listed_price,
        currency: shown.currency,
        job: args.description,
        place: args.place,
        date: args.date,
        time: args.time ?? null,
        most_to_pay: args.budget_max ?? null,
        provider_works_that_day: day.status === 'open' ? true : null,
      },
      what_happens: [
        'The provider gets this request and answers with a price. The listed price is only a start.',
        'The customer accepts or refuses the price on the website. Only then is it a booking.',
        'The customer pays the provider directly.',
      ],
    };
  }

  async send(access: AssistantAccess, draftId: string) {
    const answer = (requestId: string, again = false) => ({
      sent: true,
      ...(again ? { note: 'This request was already sent. It was not sent a second time.' } : {}),
      request_id: requestId,
      status: 'Waiting for a price from the provider. Nothing is booked yet.',
      request_url: `${emailWebBaseUrl()}/requests/${requestId}`,
    });
    const { draft, doneBefore } = await this.take(access, draftId, ['REQUEST']);
    if (doneBefore) return answer(doneBefore, true);

    const { offeringId, description, place, date, time, budgetMax } = draft.payload as RequestPayload;
    const request = await this.requests.create(access.userId, {
      serviceOfferingId: offeringId,
      description,
      locationNote: place,
      preferredDate: date,
      preferredTime: time,
      budgetMax,
    });
    await this.finish(access, draft, request.id, 'assistant.sent_request', 'ServiceRequest');
    return answer(request.id);
  }

  async prepareCancellation(access: AssistantAccess, args: { booking_id?: string; request_id?: string; reason?: string }) {
    if (!args.booking_id === !args.request_id) throw new BadRequestException('Give either a booking_id or a request_id.');
    if (args.booking_id) {
      const booking = await this.customer.mine(access, args.booking_id);
      if (!this.states.canTransition(booking.status, 'CANCELLED') || !this.states.actorAllowed(booking.status, 'CANCELLED', 'CLIENT')) {
        throw new BadRequestException('This booking can no longer be cancelled. If something is wrong, open it on the website and report a problem.');
      }
      const draft = await this.save(access, 'CANCEL_BOOKING', booking.id, { reason: args.reason });
      return { ...draft, cancelled: false, booking: await this.customer.details(access, booking.id), what_happens: this.warning };
    }
    const { requests } = await this.customer.priceRequests(access);
    const request = requests.find((one) => one.request_id === args.request_id);
    if (!request) throw new NotFoundException('There is no open request with this id.');
    const draft = await this.save(access, 'CANCEL_REQUEST', request.request_id, {});
    return { ...draft, cancelled: false, request, what_happens: this.warning };
  }

  async cancel(access: AssistantAccess, draftId: string) {
    const { draft, doneBefore } = await this.take(access, draftId, ['CANCEL_BOOKING', 'CANCEL_REQUEST']);
    if (!doneBefore) {
      if (draft.kind === 'CANCEL_BOOKING') {
        const { reason } = draft.payload as { reason?: string };
        await this.bookings.updateStatus(draft.target, access.userId, { status: 'CANCELLED', note: reason || undefined });
        await this.finish(access, draft, draft.target, 'assistant.cancelled', 'Booking');
      } else {
        await this.requests.cancel(draft.target, access.userId);
        await this.finish(access, draft, draft.target, 'assistant.cancelled', 'ServiceRequest');
      }
    }
    return {
      cancelled: true,
      ...(doneBefore ? { note: 'It was already cancelled.' } : {}),
      [draft.kind === 'CANCEL_BOOKING' ? 'booking_id' : 'request_id']: draft.target,
    };
  }

  private warning = ['The provider is told at once.', 'It cannot be undone. A new request would be needed.'];

  private async save(access: AssistantAccess, kind: Kind, target: string, payload: object) {
    const recent = await this.prisma.assistantDraft.count({
      where: { userId: access.userId, createdAt: { gte: new Date(Date.now() - 60 * MINUTE) } },
    });
    if (recent >= DRAFTS_AN_HOUR) throw new ForbiddenException('Too many tries in one hour. Use the website, or try again later.');
    const draft = await this.prisma.assistantDraft.create({
      data: {
        connectionId: access.connectionId,
        userId: access.userId,
        kind,
        target,
        payload: payload as Prisma.InputJsonObject,
        expiresAt: new Date(Date.now() + DRAFT_LIFE),
      },
    });
    return { draft_id: draft.id, valid_until: draft.expiresAt };
  }

  /**
   * Takes a draft for good, before anything is done with it. The customer's row
   * is locked meanwhile, so two calls at the same moment cannot both pass.
   */
  private take(access: AssistantAccess, id: string, kinds: Kind[]): Promise<{ draft: AssistantDraft; doneBefore: string | null }> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${access.userId} FOR UPDATE`;
      const draft = await tx.assistantDraft.findFirst({ where: { id, connectionId: access.connectionId, kind: { in: kinds } } });
      if (!draft) throw new NotFoundException('This draft does not exist. Prepare it again.');
      if (draft.usedAt) {
        if (draft.resultId) return { draft, doneBefore: draft.resultId };
        // Unknown how far the first try came, so never try the same draft again.
        throw new ConflictException('This draft was already used. Look at the requests and bookings first to see if it worked.');
      }
      if (draft.expiresAt < new Date()) throw new BadRequestException('This draft is too old. Prepare it again and show the customer the details.');
      if (draft.kind === 'REQUEST') {
        const today = await tx.assistantDraft.count({
          where: { userId: access.userId, kind: 'REQUEST', usedAt: { gte: new Date(Date.now() - DAY) } },
        });
        if (today >= REQUESTS_A_DAY) throw new ForbiddenException('An assistant can send 10 requests a day. Use the website to send more.');
        const twin = await tx.assistantDraft.findFirst({
          where: { userId: access.userId, kind: 'REQUEST', target: draft.target, usedAt: { gte: new Date(Date.now() - MINUTE) } },
          select: { id: true },
        });
        if (twin) throw new ConflictException('The same service was asked for a moment ago.');
        const offering = await tx.serviceOffering.findUnique({ where: { id: draft.target }, select: { providerId: true, serviceId: true } });
        if (offering) await this.assertNotAsked(tx, access.userId, offering);
      }
      await tx.assistantDraft.update({ where: { id }, data: { usedAt: new Date() } });
      return { draft, doneBefore: null };
    });
  }

  /** A second request for the same work would only confuse the provider. An old one that nobody answered does not count. */
  private async assertNotAsked(db: Prisma.TransactionClient, userId: string, offering: { providerId: string; serviceId: string }) {
    const open = await db.serviceRequest.findFirst({
      where: {
        client: { userId },
        providerId: offering.providerId,
        serviceId: offering.serviceId,
        status: { in: [...ACCEPTING_STATUSES] },
        createdAt: { gte: new Date(Date.now() - SAME_JOB) },
      },
      select: { id: true },
    });
    if (open) {
      throw new ConflictException(
        `The customer already asked this provider for this service: ${emailWebBaseUrl()}/requests/${open.id}. Wait for the price, or cancel that request first.`,
      );
    }
  }

  private async finish(access: AssistantAccess, draft: AssistantDraft, resultId: string, action: string, entity: string) {
    await this.prisma.assistantDraft.update({ where: { id: draft.id }, data: { resultId } });
    await this.audit.log(access.userId, action, entity, resultId, { connectionId: access.connectionId });
  }
}
