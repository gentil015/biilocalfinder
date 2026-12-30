import { hasTime } from '../common/kigali-day';
import { Injectable, Logger } from '@nestjs/common';
import { NotificationType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type Data = Record<string, unknown>;

const PERSON = { select: { firstName: true, lastName: true, avatarUrl: true } } satisfies Prisma.UserDefaultArgs;
const COMPANY = {
  select: { id: true, userId: true, businessName: true, logoUrl: true, user: { select: { avatarUrl: true } } },
} satisfies Prisma.ProviderDefaultArgs;
const CLIENT = { select: { userId: true, user: PERSON } } satisfies Prisma.ClientProfileDefaultArgs;
const JOB = {
  select: { title: true, service: { select: { name: true } }, client: CLIENT, conversations: { select: { id: true, providerId: true } } },
} satisfies Prisma.ServiceRequestDefaultArgs;

type Company = Prisma.ProviderGetPayload<typeof COMPANY>;
type Client = Prisma.ClientProfileGetPayload<typeof CLIENT>;
type Job = Prisma.ServiceRequestGetPayload<typeof JOB>;

/** Messages about work to look at, where a big picture helps. */
const SHOWS_WORK: ReadonlySet<NotificationType> = new Set<NotificationType>([
  'NEW_PROVIDER_MATCH',
  'SERVICE_DISCOVERY_SUMMARY',
  'ENGAGEMENT_REENGAGEMENT',
  'FAVORITE_PROVIDER_UPDATE',
  'FAVORITE_PROVIDER_AVAILABLE',
  'BOOK_AGAIN',
  'PROVIDER_NEW_WORK',
]);

/**
 * A message is written with ids only. This finds what the reader wants to
 * see: who it is about, their picture, the service, and the chat to answer in.
 */
@Injectable()
export class NotificationContextService {
  private readonly logger = new Logger(NotificationContextService.name);

  constructor(private prisma: PrismaService) {}

  async fill(type: NotificationType, userId: string, data: Data | undefined, timeZone?: string | null): Promise<Data> {
    const known = data ?? {};
    // A missing name or picture must never stop the message itself.
    const found = await this.find(type, userId, known).catch((error: Error) => {
      this.logger.warn(`No details for ${type}: ${error.message}`);
      return {} as Data;
    });
    const when = readableTime(known.scheduledAt, timeZone);
    const filled: Data = { ...(when ? { when } : {}), ...found };
    // What the sender wrote wins.
    for (const [key, value] of Object.entries(known)) if (value !== undefined && value !== null && value !== '') filled[key] = value;
    return Object.fromEntries(Object.entries(filled).filter(([, value]) => value !== undefined && value !== null));
  }

  private async find(type: NotificationType, userId: string, data: Data): Promise<Data> {
    const id = (key: string) => (typeof data[key] === 'string' && data[key] ? (data[key] as string) : undefined);

    if (id('bookingId')) {
      const booking = await this.prisma.booking.findUnique({
        where: { id: id('bookingId') },
        select: { scheduledAt: true, provider: COMPANY, client: CLIENT, serviceRequest: JOB, review: { select: { rating: true } } },
      });
      if (!booking) return {};
      return {
        ...this.job(booking.serviceRequest, booking.provider),
        ...this.other(userId, booking.provider, booking.client),
        ...(type === 'NEW_REVIEW' && booking.review ? { reviewerName: firstName(booking.client), rating: booking.review.rating } : {}),
      };
    }
    if (id('quoteId')) {
      const quote = await this.prisma.quote.findUnique({
        where: { id: id('quoteId') },
        select: { provider: COMPANY, request: JOB },
      });
      return quote ? { ...this.job(quote.request, quote.provider), ...this.other(userId, quote.provider, quote.request.client) } : {};
    }
    if (id('requestId')) {
      const request = await this.prisma.serviceRequest.findUnique({ where: { id: id('requestId') }, ...JOB });
      if (!request) return {};
      // The client reading about their own request needs no picture of themselves.
      const own = request.client.userId === userId;
      return { ...this.job(request), ...(own ? {} : this.client(request.client)) };
    }
    if (id('conversationId')) {
      const people = await this.prisma.conversationParticipant.findMany({
        where: { conversationId: id('conversationId') },
        select: { client: CLIENT, provider: COMPANY },
      });
      const partner = people.find((person) => (person.client?.userId ?? person.provider?.userId) !== userId);
      const who = partner?.provider ? this.company(partner.provider) : partner?.client ? this.client(partner.client) : {};
      return { ...who, senderName: (who as Data).avatarName, chatId: id('conversationId') };
    }

    const several = Array.isArray(data.providerIds) ? data.providerIds.find((value) => typeof value === 'string') : undefined;
    const providerId = id('providerId') ?? several;
    if (!providerId) return {};
    const provider = await this.prisma.provider.findUnique({ where: { id: providerId }, ...COMPANY });
    // A tip about the reader's own profile shows our own icon.
    if (!provider || provider.userId === userId) return {};
    return {
      ...this.company(provider),
      ...(SHOWS_WORK.has(type) ? { imageUrl: await this.workPicture(providerId, id('offeringId')) } : {}),
    };
  }

  /** Without a provider the chat is only known when the request has a single one. */
  private job(request: Job, provider?: Company): Data {
    const chats = provider ? request.conversations.filter((chat) => chat.providerId === provider.id) : request.conversations;
    return { serviceName: request.service?.name ?? request.title, chatId: chats.length === 1 ? chats[0].id : undefined };
  }

  /** The other side of the job. */
  private other(userId: string, provider: Company, client: Client): Data {
    return client.userId === userId ? this.company(provider) : this.client(client);
  }

  private company(provider: Company): Data {
    return {
      avatarName: provider.businessName,
      avatarUrl: provider.logoUrl ?? provider.user.avatarUrl,
      providerName: provider.businessName,
    };
  }

  private client(client: Client): Data {
    return { avatarName: firstName(client), avatarUrl: client.user.avatarUrl, clientName: firstName(client) };
  }

  private async workPicture(providerId: string, offeringId?: string) {
    const offering = await this.prisma.serviceOfferingImage.findFirst({
      where: { serviceOffering: { providerId, isActive: true, ...(offeringId ? { id: offeringId } : {}) } },
      orderBy: { position: 'asc' },
      select: { url: true },
    });
    if (offering) return offering.url;
    const work = await this.prisma.portfolioImage.findFirst({
      where: { mediaType: 'IMAGE', portfolio: { providerId } },
      orderBy: { portfolio: { createdAt: 'desc' } },
      select: { url: true },
    });
    return work?.url;
  }
}

function firstName(client: Client) {
  return client.user.firstName?.trim() || undefined;
}

/** "28/12, 14:00": the same in all our languages. */
export function readableTime(value: unknown, timeZone?: string | null) {
  const date = typeof value === 'string' ? new Date(value) : undefined;
  if (!date || Number.isNaN(date.getTime())) return undefined;
  const day = { day: '2-digit', month: '2-digit' } as const;
  // Only a day was agreed: a time would be wrong.
  if (!hasTime(date)) return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...day }).format(date);
  const format = (zone: string) =>
    new Intl.DateTimeFormat('en-GB', { timeZone: zone, ...day, hour: '2-digit', minute: '2-digit' }).format(date);
  try {
    return format(timeZone || 'Africa/Kigali');
  } catch {
    return format('Africa/Kigali');
  }
}
