import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { NotificationType, Prisma, RestrictionType } from '@prisma/client';
import { BookingsService } from '../bookings/bookings.service';
import { ScheduledTasksService } from '../common/services/scheduled-tasks.service';
import { sameWork } from '../common/general-service';
import { visibleOwner, visibleProvider } from '../common/visible-provider';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderContextService } from '../providers/provider-context.service';
import { AskRegularDto } from './dto';
import { NEXT_VISIT, withNextVisit } from './next-visit';
import { visitAfter } from './regular-dates';

const HOUR = 60 * 60_000;
/** Visits are booked this long before, so both sides can still move or skip one. */
const AHEAD = 8 * 24 * HOUR;
const AT_A_TIME = 50;

const REGULAR = {
  firstBooking: { include: { serviceRequest: { include: { attributeSnapshots: true } }, quote: true, agreement: true, assignedMembership: { select: { status: true } } } },
  service: { select: { name: true } },
  client: { select: { userId: true, user: { select: { firstName: true } } } },
  provider: { select: { userId: true, businessName: true } },
} satisfies Prisma.RegularBookingInclude;
type Regular = Prisma.RegularBookingGetPayload<{ include: typeof REGULAR }>;

/**
 * The same work with the same person every week or month. The provider agrees
 * once; then each visit becomes an ordinary confirmed booking.
 */
@Injectable()
export class RegularService implements OnModuleInit {
  private readonly logger = new Logger(RegularService.name);

  constructor(
    private prisma: PrismaService,
    private bookings: BookingsService,
    private notifications: NotificationsService,
    private providers: ProviderContextService,
    private tasks: ScheduledTasksService,
  ) {}

  onModuleInit() {
    this.tasks.register('regular-bookings', { everyMinutes: 60 }, () => this.bookDue());
  }

  /** The open ones of this person, on both sides. */
  async mine(userId: string) {
    const providerIds = await this.providers.getProviderIdsForUser(userId);
    const open = await this.prisma.regularBooking.findMany({
      where: { status: { in: ['ASKED', 'ACTIVE'] }, OR: [{ client: { userId } }, { providerId: { in: providerIds } }] },
      select: {
        id: true, every: true, status: true, nextAt: true, startAt: true, price: true, currency: true, firstBookingId: true,
        service: { select: { name: true } },
        client: { select: { userId: true, user: { select: { firstName: true, lastName: true } } } },
        provider: { select: { businessName: true } },
        visits: NEXT_VISIT,
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return open.map(({ client, provider, service, ...row }) => {
      const { nextBookingId, ...regular } = withNextVisit(row);
      const asClient = client.userId === userId;
      return {
        ...regular,
        service: service.name,
        side: asClient ? 'CLIENT' : 'PROVIDER',
        with: asClient ? provider.businessName : `${client.user.firstName} ${client.user.lastName}`.trim(),
        /** Where to look at it and stop it. */
        bookingId: nextBookingId ?? regular.firstBookingId,
      };
    });
  }

  async ask(userId: string, dto: AskRegularDto) {
    const booking = await this.prisma.booking.findUnique({ where: { id: dto.bookingId }, include: { serviceRequest: { select: { serviceId: true } } } });
    if (!booking) throw new NotFoundException('Booking not found');
    const { role } = await this.bookings.assertParticipant(booking, userId);
    if (role !== 'CLIENT') throw new ForbiddenException('Only the client can ask for this');
    if (booking.status !== 'COMPLETED') throw new BadRequestException('Finish one job first. Then you can ask for it regularly.');
    const startAt = new Date(dto.startAt);
    if (startAt.getTime() < Date.now() + 2 * HOUR || startAt.getTime() > Date.now() + 92 * 24 * HOUR) {
      throw new BadRequestException('Choose a first day between today and 3 months from now.');
    }
    const { serviceId } = booking.serviceRequest;
    if (await this.whyNot(booking.providerId, booking.clientId, serviceId)) throw new BadRequestException('This provider cannot take this work now.');

    let created: { id: string };
    try {
      created = await this.prisma.regularBooking.create({
        data: {
          clientId: booking.clientId, providerId: booking.providerId, serviceId, firstBookingId: booking.id,
          every: dto.every, startAt, nextAt: startAt, price: booking.agreedPrice, currency: booking.currency,
        },
        select: { id: true },
      });
    } catch (error) {
      if ((error as Prisma.PrismaClientKnownRequestError).code !== 'P2002') throw error;
      throw new BadRequestException('You already have a regular booking for this work with this provider.');
    }
    const regular = await this.load(created.id);
    await this.tell(regular, 'PROVIDER', 'BOOKING_REGULAR_ASKED', booking.id, 'asked');
    return created;
  }

  async answer(userId: string, id: string, yes: boolean) {
    const regular = await this.load(id);
    if ((await this.bookings.assertParticipant(regular.firstBooking, userId)).role !== 'PROVIDER') throw new ForbiddenException('Only the provider can answer');
    // The first day may have passed before the answer.
    const nextAt = visitAfter(regular.startAt, regular.every, new Date(Math.max(Date.now() + 2 * HOUR, regular.startAt.getTime() - 1)));
    const claimed = await this.prisma.regularBooking.updateMany({
      where: { id, status: 'ASKED' },
      data: yes ? { status: 'ACTIVE', answeredAt: new Date(), nextAt } : { status: 'DECLINED', answeredAt: new Date(), endedAt: new Date() },
    });
    if (!claimed.count) throw new BadRequestException('This was already answered or stopped.');
    const first = yes ? await this.bookVisit({ ...regular, status: 'ACTIVE', nextAt }, false) : null;
    await this.tell(regular, 'CLIENT', yes ? 'BOOKING_REGULAR_YES' : 'BOOKING_REGULAR_NO', first ?? regular.firstBookingId, 'answer', nextAt);
    return { status: yes ? 'ACTIVE' : 'DECLINED' };
  }

  /** Either side, at any time. Visits that did not start are cancelled too. */
  async stop(userId: string, id: string) {
    const regular = await this.load(id);
    const { role } = await this.bookings.assertParticipant(regular.firstBooking, userId);
    const claimed = await this.prisma.regularBooking.updateMany({
      where: { id, status: role === 'CLIENT' ? { in: ['ASKED', 'ACTIVE'] } : 'ACTIVE' },
      data: { status: 'ENDED', endedAt: new Date() },
    });
    if (!claimed.count) throw new BadRequestException('This was already answered or stopped.');
    const visits = await this.prisma.booking.findMany({
      where: { regularId: id, status: 'CONFIRMED', onTheWayAt: null, arrivedAt: null, scheduledAt: { gt: new Date() } },
      select: { id: true },
    });
    for (const visit of visits) {
      // One visit that cannot be cancelled any more must not keep the others.
      await this.bookings
        .updateStatus(visit.id, userId, { status: 'CANCELLED', note: 'Regular booking stopped' }, { quiet: true })
        .catch((error: Error) => this.logger.error(`Visit ${visit.id} of regular booking ${id}: ${error.message}`));
    }
    // An unanswered wish that is taken back needs no alert.
    if (regular.status === 'ACTIVE') await this.tell(regular, role === 'CLIENT' ? 'PROVIDER' : 'CLIENT', 'BOOKING_REGULAR_STOPPED', regular.firstBookingId, 'stopped');
    return { status: 'ENDED' };
  }

  /** Every hour: the visits of the next 8 days become bookings. */
  async bookDue(now = new Date()) {
    let booked = 0;
    const due = await this.prisma.regularBooking.findMany({
      where: { status: 'ACTIVE', nextAt: { lte: new Date(now.getTime() + AHEAD) } },
      include: REGULAR,
      orderBy: { nextAt: 'asc' },
      take: AT_A_TIME,
    });
    for (const regular of due) {
      try {
        if (await this.whyNot(regular.providerId, regular.clientId, regular.serviceId)) {
          await this.end(regular);
          continue;
        }
        // After days without a run, a visit that is past is not booked any more.
        const nextAt = regular.nextAt > now ? regular.nextAt : visitAfter(regular.startAt, regular.every, now);
        if (await this.bookVisit(regular, true, nextAt)) booked++;
      } catch (error) {
        this.logger.error(`Regular booking ${regular.id}: ${(error as Error).message}`);
      }
    }
    if (booked) this.logger.log(`Booked ${booked} regular visits`);
    return booked;
  }

  private async bookVisit(regular: Regular, tell: boolean, at = regular.nextAt): Promise<string | null> {
    const { firstBooking: first } = regular;
    const { serviceRequest: asked, quote, agreement } = first;
    const time = new Date(at.getTime() + 2 * HOUR).toISOString().slice(11, 16);
    const now = new Date();
    const id = await this.prisma.$transaction(async (tx) => {
      // First the next date: two copies of the API never book the same visit.
      const claimed = await tx.regularBooking.updateMany({
        where: { id: regular.id, status: 'ACTIVE', nextAt: regular.nextAt },
        data: { nextAt: visitAfter(regular.startAt, regular.every, at) },
      });
      if (!claimed.count) return null;
      const request = await tx.serviceRequest.create({
        data: {
          clientId: regular.clientId, providerId: regular.providerId, serviceId: regular.serviceId, serviceOfferingId: asked.serviceOfferingId,
          locationId: asked.locationId, locationNote: asked.locationNote, title: asked.title, description: asked.description,
          additionalNotes: asked.additionalNotes, preferredDate: at, preferredTime: time, status: 'BOOKED',
          attributeSnapshots: { create: asked.attributeSnapshots.map(({ attributeName, attributeValue }) => ({ attributeName, attributeValue })) },
        },
      });
      const terms = { currency: regular.currency, includedItems: quote.includedItems, excludedItems: quote.excludedItems };
      const price = await tx.quote.create({
        data: {
          ...terms, requestId: request.id, providerId: regular.providerId, price: regular.price, status: 'ACCEPTED',
          estimatedDuration: quote.estimatedDuration, proposedDate: at, description: quote.description, materials: quote.materials,
        },
      });
      const serviceTitle = agreement?.serviceTitle ?? regular.service.name;
      const agreed = await tx.priceAgreement.create({
        data: {
          ...terms, serviceRequestId: request.id, quoteId: price.id, serviceTitle, requestTitle: asked.title, finalPrice: regular.price,
          conditions: agreement?.conditions ?? quote.description,
          snapshot: { ...terms, serviceTitle, requestTitle: asked.title, finalPrice: String(regular.price), regularId: regular.id, proposedDate: at.toISOString() },
          clientUserId: regular.client.userId, providerUserId: regular.provider.userId,
          clientAgreedAt: regular.createdAt, providerAgreedAt: regular.answeredAt ?? now,
        },
      });
      const booking = await tx.booking.create({
        data: {
          serviceRequestId: request.id, quoteId: price.id, agreementId: agreed.id, regularId: regular.id,
          clientId: regular.clientId, providerId: regular.providerId, status: 'CONFIRMED',
          agreedPrice: regular.price, currency: regular.currency, scheduledAt: at,
          expectedMinutes: first.expectedMinutes, branchId: first.branchId,
          ...(first.assignedMembership?.status === 'ACTIVE' ? { assignedMembershipId: first.assignedMembershipId, assignedAt: now } : {}),
          // The first job already asked for a review; not again every week.
          reviewRequestSentAt: now, reviewFollowUpSentAt: now,
          statusHistory: { create: { toStatus: 'CONFIRMED', note: 'Regular booking' } },
        },
      });
      return booking.id;
    });
    if (id && tell) {
      for (const side of ['CLIENT', 'PROVIDER'] as const) await this.tell(regular, side, 'BOOKING_VISIT_PLANNED', id, id, at);
    }
    return id;
  }

  private async end(regular: Regular) {
    const claimed = await this.prisma.regularBooking.updateMany({ where: { id: regular.id, status: 'ACTIVE' }, data: { status: 'ENDED', endedAt: new Date() } });
    if (!claimed.count) return;
    for (const side of ['CLIENT', 'PROVIDER'] as const) await this.tell(regular, side, 'BOOKING_REGULAR_STOPPED', regular.firstBookingId, 'ended');
  }

  /** True when one of the two may not work here now, or the provider no longer offers this service. */
  private async whyNot(providerId: string, clientId: string, serviceId: string): Promise<boolean> {
    const wanted = await sameWork(this.prisma, [serviceId]);
    const [provider, client] = await Promise.all([
      this.prisma.provider.findFirst({ where: { ...visibleProvider(), id: providerId, services: { some: { serviceId: { in: wanted }, isActive: true } } }, select: { userId: true } }),
      this.prisma.clientProfile.findFirst({ where: { id: clientId, user: visibleOwner() }, select: { userId: true } }),
    ]);
    if (!provider || !client) return true;
    const restricted = await this.prisma.accountRestriction.findFirst({
      where: {
        userId: { in: [provider.userId, client.userId] },
        status: 'ACTIVE',
        restrictionType: RestrictionType.BOOKING_RESTRICTED,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      select: { id: true },
    });
    return Boolean(restricted);
  }

  private async load(id: string) {
    const regular = await this.prisma.regularBooking.findUnique({ where: { id }, include: REGULAR });
    if (!regular) throw new NotFoundException('Booking not found');
    return regular;
  }

  private tell(regular: Regular, side: 'CLIENT' | 'PROVIDER', type: NotificationType, bookingId: string, event: string, at?: Date) {
    const person = side === 'CLIENT' ? regular.provider.businessName : regular.client.user.firstName;
    const [title, body] = {
      BOOKING_REGULAR_ASKED: [`${person} wants you regularly`, `Service: ${regular.service.name}. See the days and answer.`],
      BOOKING_REGULAR_YES: [`${person} said yes`, 'Your regular booking has started.'],
      BOOKING_REGULAR_NO: [`${person} cannot come regularly`, 'You can still ask for one job, or find someone else.'],
      BOOKING_REGULAR_STOPPED: ['A regular booking stopped', `${regular.service.name} with ${person}. No new visits will be booked.`],
      BOOKING_VISIT_PLANNED: [`Next visit: ${regular.service.name}`, `With ${person}. You can still move it or skip it.`],
    }[type as string]!;
    const eventKey = `regular:${regular.id}:${event}:${side}`;
    return this.notifications.notify({
      userId: side === 'CLIENT' ? regular.client.userId : regular.provider.userId,
      type,
      title,
      body,
      data: { bookingId, person, serviceName: regular.service.name, ...(at ? { scheduledAt: at.toISOString() } : {}) },
      // The reminder one day before rings the phone; every week a second alert is too much.
      ...(type === 'BOOKING_VISIT_PLANNED' && regular.every !== 'MONTH' ? { channels: ['inApp'] as const satisfies readonly string[] as any } : {}),
      eventKey,
      dedupeKey: eventKey,
    });
  }
}
