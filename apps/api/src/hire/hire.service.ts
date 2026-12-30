import { BadRequestException, ForbiddenException, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import type { BookingStatus, NotificationType, Prisma } from '@prisma/client';
import { BookingsService } from '../bookings/bookings.service';
import { ScheduledTasksService } from '../common/services/scheduled-tasks.service';
import { MessagingService } from '../messaging/messaging.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { QuotesService } from '../quotes/quotes.service';
import { AnswerHireDto } from './dto';
import { NOT_BOOKED } from './hire-rules';

const HOUR = 60 * 60_000;
const ASK_AFTER = 5 * 24 * HOUR;
const LEFT: BookingStatus[] = ['ACCEPTED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED'];
const OVER = 'This was already answered.';

const kigaliDay = (date: Date) => new Date(date.getTime() + 2 * HOUR).toISOString().slice(0, 10);

const CHAT = {
  provider: { select: { id: true, userId: true, businessName: true } },
  serviceRequest: { select: { id: true, status: true, createdAt: true, client: { select: { userId: true, user: { select: { firstName: true } } } } } },
  hireCheck: true,
} satisfies Prisma.ConversationInclude;

/**
 * People who talked here but did not book. The client is asked once if they
 * hired this provider. If the provider agrees, the job is recorded as a
 * completed booking, so the client can leave a review.
 */
@Injectable()
export class HireService implements OnModuleInit {
  private readonly logger = new Logger(HireService.name);

  constructor(
    private prisma: PrismaService,
    private messaging: MessagingService,
    private quotes: QuotesService,
    private bookings: BookingsService,
    private notifications: NotificationsService,
    private tasks: ScheduledTasksService,
  ) {}

  onModuleInit() {
    this.tasks.register('hire-checks', { everyMinutes: 60 }, async () => ({ asked: await this.askDue(), finished: await this.finishLeft() }));
  }

  async askDue(now = new Date()) {
    const chats = await this.prisma.conversation.findMany({
      where: {
        hireCheck: null,
        providerId: { not: null },
        serviceRequest: { status: { in: [...NOT_BOOKED] }, booking: null },
        messages: { some: { kind: 'TEXT', deletedAt: null, createdAt: { lte: new Date(now.getTime() - ASK_AFTER) } } },
      },
      include: CHAT,
      orderBy: { createdAt: 'asc' },
      take: 100,
    });
    let asked = 0;
    for (const chat of chats) {
      // One row per chat: another copy of the server cannot ask again.
      const claimed = await this.prisma.hireCheck.createMany({ data: { conversationId: chat.id }, skipDuplicates: true });
      if (!claimed.count) continue;
      // A client who wrote to three providers finds the question in every chat, but gets one alert.
      await this.tell(chat, 'HIRE_ASKED', `request:${chat.serviceRequest!.id}:hire-asked`);
      asked++;
    }
    if (asked) this.logger.log(`Asked about ${asked} chats without a booking`);
    return asked;
  }

  async answer(conversationId: string, userId: string, dto: AnswerHireDto) {
    const { chat, side } = await this.load(conversationId, userId);
    if (side !== 'CLIENT') throw new ForbiddenException('Only the client can answer this');
    this.assertNotBooked(chat);
    if (dto.hired && (dto.doneOn! > kigaliDay(new Date()) || dto.doneOn! < kigaliDay(chat.serviceRequest!.createdAt))) {
      throw new BadRequestException('Choose a day between your request and today.');
    }
    const answered = await this.prisma.hireCheck.updateMany({
      where: { conversationId, status: 'ASKED' },
      data: dto.hired
        ? { status: 'YES', price: dto.price, doneOn: new Date(`${dto.doneOn}T00:00:00Z`), answeredAt: new Date() }
        : { status: 'NO', answeredAt: new Date() },
    });
    if (!answered.count) throw new BadRequestException(OVER);
    if (dto.hired) await this.tell(chat, 'HIRE_CLAIMED');
    return { ok: true };
  }

  async confirm(conversationId: string, userId: string, yes: boolean) {
    const { chat, side } = await this.load(conversationId, userId);
    if (side !== 'PROVIDER') throw new ForbiddenException('Only the provider can answer');
    const set = (from: 'YES' | 'CONFIRMED', status: 'YES' | 'CONFIRMED' | 'DENIED') =>
      this.prisma.hireCheck.updateMany({ where: { conversationId, status: from }, data: { status, confirmedAt: status === 'YES' ? null : new Date() } });
    if (!(await set('YES', yes ? 'CONFIRMED' : 'DENIED')).count) throw new BadRequestException(OVER);
    if (!yes) {
      await this.tell(chat, 'HIRE_DENIED');
      return { bookingId: null };
    }
    let booking: { id: string; status: BookingStatus };
    try {
      booking = await this.book(chat);
    } catch (error) {
      // Nothing was booked, so the provider can press again.
      await set('CONFIRMED', 'YES');
      throw error;
    }
    // If this stops halfway, the hourly task finishes it.
    await this.finish(chat, booking).catch((error) => this.logger.error(`Hire check of chat ${chat.id}: ${(error as Error).message}`));
    return { bookingId: booking.id };
  }

  /** Bookings that `finish` could not complete the first time. */
  async finishLeft(now = new Date()) {
    const left = await this.prisma.booking.findMany({
      where: { confirmedLater: true, status: { in: LEFT.slice(0, -1) }, updatedAt: { lt: new Date(now.getTime() - 5 * 60_000) } },
      select: { id: true, status: true, serviceRequestId: true, providerId: true },
      take: 50,
    });
    for (const booking of left) {
      const chat = await this.prisma.conversation.findFirst({ where: { serviceRequestId: booking.serviceRequestId, providerId: booking.providerId }, include: CHAT });
      if (chat) await this.finish(chat, booking);
    }
    return left.length;
  }

  /** The client's price as an offer that both sides already agree on. */
  private async book(chat: Chat) {
    this.assertNotBooked(chat);
    const { price, currency, doneOn } = chat.hireCheck!;
    const { id: requestId, client } = chat.serviceRequest!;
    const quote = await this.prisma.quote.create({ data: { requestId, providerId: chat.provider!.id, price: price!, currency, proposedDate: doneOn } });
    try {
      return await this.quotes.accept(quote.id, client.userId, {}, { confirmedLater: true });
    } catch (error) {
      await this.prisma.quote.deleteMany({ where: { id: quote.id, status: 'PENDING' } });
      throw error;
    }
  }

  /** Every normal step up to completed, without the alert of each step. */
  private async finish(chat: Chat, booking: { id: string; status: BookingStatus }) {
    // Our own message asks for the review.
    await this.prisma.booking.update({ where: { id: booking.id }, data: { reviewRequestSentAt: new Date() } });
    // As the owner: a team member may answer in the chat without being assigned to the new booking.
    for (const status of LEFT.slice(LEFT.indexOf(booking.status) + 1)) {
      await this.bookings.updateStatus(booking.id, chat.provider!.userId, { status, note: 'Confirmed later' }, { quiet: true });
    }
    await this.tell(chat, 'HIRE_CONFIRMED', undefined, booking.id);
  }

  private assertNotBooked(chat: Chat) {
    if (!(NOT_BOOKED as readonly unknown[]).includes(chat.serviceRequest!.status)) throw new BadRequestException('This job is already booked or closed.');
  }

  private async load(conversationId: string, userId: string) {
    const viewer = await this.messaging.assertParticipant(conversationId, userId);
    const chat = await this.prisma.conversation.findUniqueOrThrow({ where: { id: conversationId }, include: CHAT });
    if (!chat.serviceRequest || !chat.provider || !chat.hireCheck) throw new BadRequestException(OVER);
    return { chat, side: viewer.clientId ? ('CLIENT' as const) : ('PROVIDER' as const) };
  }

  private tell(chat: Chat, type: NotificationType, eventKey = `conversation:${chat.id}:${type}`, bookingId?: string) {
    const provider = chat.provider!.businessName;
    const client = chat.serviceRequest!.client;
    const [title, body] = {
      HIRE_ASKED: [`Did you hire ${provider}?`, 'Tell us in the chat. When they confirm it, you can leave a review.'],
      HIRE_CLAIMED: [`Did you work for ${client.user.firstName}?`, 'Your client says that you did this job. Confirm it, and they can leave you a review.'],
      HIRE_CONFIRMED: [`${provider} confirmed the job`, 'You can leave a review now.'],
      HIRE_DENIED: [`${provider} did not confirm the job`, 'If this is not right, write to them in the chat.'],
    }[type as string]!;
    return this.notifications.notify({
      userId: type === 'HIRE_CLAIMED' ? chat.provider!.userId : client.userId,
      type,
      title,
      body,
      data: bookingId ? { bookingId } : { conversationId: chat.id },
      eventKey,
      dedupeKey: eventKey,
    });
  }
}

type Chat = Prisma.ConversationGetPayload<{ include: typeof CHAT }>;
