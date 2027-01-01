import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { MessageKind, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { sameWork } from '../common/general-service';
import { NotificationsService } from '../notifications/notifications.service';
import { refreshChatCards } from '../messaging/refresh-cards';
import { BookingsService } from '../bookings/bookings.service';
import { MessagingService } from '../messaging/messaging.service';
import { InteractionService } from '../personalization/interactions/interaction.service';
import { ALLOWED_DOCUMENT_MIME_TYPES, MAX_UPLOAD_BYTES, STORAGE_SERVICE, StorageService } from '../files/storage.interface';
import { LICENSED_CATEGORIES } from '../providers/provider-review.service';
import { sniffMime } from '../verification/file-sniffer';
import { ProviderContextService } from '../providers/provider-context.service';
import { WorkspaceContextService } from '../common/workspace/workspace-context.service';
import { CreateQuoteDto } from './dto/create-quote.dto';
import { ProposeRevisionDto } from './dto/propose-revision.dto';
import { AcceptQuoteDto } from './dto/accept-quote.dto';
import { RestrictionType } from '@prisma/client';
import { describeOffer } from './offer-state';

export const QUOTE_ATTACHMENT_PREFIX = 'quote-attachments';

const QUOTE_INCLUDE = {
  revisions: { orderBy: { createdAt: 'asc' as const } },
  provider: { select: { id: true, businessName: true, logoUrl: true, rating: true, reviewCount: true, user: { select: { avatarUrl: true } } } },
  request: true,
  attachments: true,
};

// A request can still take (new) quotes or negotiation in these statuses.
const ACCEPTING_STATUSES = ['OPEN', 'QUOTED', 'NEGOTIATING'] as const;
type AcceptingStatus = (typeof ACCEPTING_STATUSES)[number];

@Injectable()
export class QuotesService {
  private readonly logger = new Logger(QuotesService.name);

  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    private messaging: MessagingService,
    private interactions: InteractionService,
    @Inject(STORAGE_SERVICE) private storage: StorageService,
    private providerContext: ProviderContextService,
    private bookings: BookingsService,
    private workspaceContext?: WorkspaceContextService,
  ) {}

  // Quote attachments (reference photos, spec sheets) are namespaced per
  // provider, same pattern as verification documents and review photos —
  // create() below only accepts keys under the calling provider's own
  // prefix, and only ones the storage layer can actually see.
  async uploadAttachment(providerUserId: string, file: Express.Multer.File | undefined) {
    if (!file) throw new BadRequestException('No file provided');
    if (file.size > MAX_UPLOAD_BYTES) throw new BadRequestException('File is too large (max 8 MB)');
    const mime = sniffMime(file.buffer);
    if (!mime || !ALLOWED_DOCUMENT_MIME_TYPES.includes(mime)) {
      throw new BadRequestException('Only JPEG, PNG, WEBP images or PDF files are allowed');
    }
    const provider = await this.providerContext.resolveForUser(providerUserId);

    const result = await this.storage.upload(file.buffer, file.originalname, mime, `${QUOTE_ATTACHMENT_PREFIX}/${provider.id}`);
    return { storageKey: result.key, url: result.url, fileName: file.originalname.slice(0, 200), mimeType: mime };
  }

  async create(providerUserId: string, dto: CreateQuoteDto) {
    const provider = await this.providerContext.resolveForUser(providerUserId);
    await this.assertBookingAllowed(providerUserId);

    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: dto.requestId },
      include: { serviceOffering: { select: { currency: true } } },
    });
    if (!request) throw new NotFoundException('Service request not found');
    const active = this.workspaceContext?.getForUser(providerUserId);
    if (active?.role === 'MEMBER' && request.assignedMembershipId !== active.membershipId) {
      throw new ForbiddenException('This request is not assigned to you');
    }

    // Not public yet means not competing yet. A request that was already sent
    // to this profile can still be answered.
    if (provider.onboardingStep !== 'COMPLETED' && request.providerId !== provider.id) {
      throw new ForbiddenException('Finish setting up your profile before you send prices');
    }

    // Direct requests are private to the pinned provider — unless the client
    // opened them to the marketplace (isPublic), in which case any provider
    // of the service may compete. Broadcast requests (providerId null) are
    // the marketplace itself. A provider the matcher identified for a
    // related/similar service is also a legitimate participant: otherwise we
    // would notify them about a request they are not allowed to open or quote.
    const matched = await this.providerMatchedRequest(provider.id, request.id);
    if (request.providerId && request.providerId !== provider.id) {
      const canCompete =
        (request.isPublic || matched) &&
        (matched || (await this.providerOffersService(provider.id, request.serviceId)));
      if (!canCompete) {
        throw new ForbiddenException('This request was sent to a different provider');
      }
    } else if (
      request.providerId === null &&
      !matched &&
      !(await this.providerOffersService(provider.id, request.serviceId))
    ) {
      throw new BadRequestException('You can only quote requests for a service you offer');
    }

    if (!ACCEPTING_STATUSES.includes(request.status as AcceptingStatus)) {
      throw new BadRequestException('This request is no longer accepting quotes');
    }
    if (dto.expiresAt && new Date(dto.expiresAt).getTime() <= Date.now()) {
      throw new BadRequestException('expiresAt must be in the future');
    }

    const attachments = dto.attachments ?? [];
    const attachmentPrefix = `${QUOTE_ATTACHMENT_PREFIX}/${provider.id}/`;
    const seenKeys = new Set<string>();
    for (const a of attachments) {
      if (!a.storageKey.startsWith(attachmentPrefix) || a.storageKey.includes('..')) {
        throw new BadRequestException('Invalid attachment reference');
      }
      if (seenKeys.has(a.storageKey)) throw new BadRequestException('The same attachment was included twice');
      seenKeys.add(a.storageKey);
    }
    const stats = await Promise.all(attachments.map((a) => this.storage.statObject(a.storageKey)));
    if (stats.some((s) => !s)) throw new BadRequestException('One or more attachments were not found. Upload them again.');

    const quote = await this.prisma.quote.create({
      data: {
        requestId: dto.requestId,
        providerId: provider.id,
        price: dto.price,
        currency: dto.currency ?? request.serviceOffering?.currency ?? undefined,
        estimatedDuration: dto.estimatedDuration,
        proposedDate: dto.proposedDate ? new Date(dto.proposedDate) : undefined,
        place: dto.place?.trim() || undefined,
        description: dto.description,
        materials: dto.materials,
        includedItems: dto.includedItems ?? [],
        excludedItems: dto.excludedItems ?? [],
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
        attachments: {
          create: attachments.map((a) => ({
            storageKey: a.storageKey,
            url: this.storage.getUrl(a.storageKey),
            fileName: a.fileName,
          })),
        },
      },
      include: QUOTE_INCLUDE,
    });

    // A broadcast request is claimed by whoever quotes it first (providerId
    // moves to them). A direct or client-opened request keeps its pinned
    // provider — a competing quote must never reassign the primary provider
    // or its client↔provider conversation.
    await this.prisma.serviceRequest.update({
      where: { id: dto.requestId },
      data: request.providerId === null ? { providerId: provider.id, status: 'QUOTED' } : { status: 'QUOTED' },
    });

    await this.notifications.notify({
      userId: await this.clientUserId(request.clientId),
      type: 'NEW_QUOTE',
      title: 'New quote received',
      body: `${provider.businessName} sent you a price offer of ${formatMoney(dto.price, quote.currency)}`,
      data: { requestId: dto.requestId, quoteId: quote.id, amount: String(dto.price), currency: quote.currency },
    });
    await this.messaging.createConversationEvent({
      requestId: dto.requestId,
      providerId: provider.id,
      senderId: providerUserId,
      kind: MessageKind.PRICE_OFFER,
      quoteId: quote.id,
      body: dto.description ?? null,
    });

    return quote;
  }

  // The client sees every quote on their request (that is the point of
  // competition). Providers never see each other's — quote amounts are
  // private between client and each provider — so a provider only ever
  // receives their own quotes back, and only for requests they are party to:
  // the pinned provider, a provider the marketplace is open to, or anyone
  // who already quoted (retained even after the client closes competition).
  async findForRequest(requestId: string, userId: string) {
    const request = await this.prisma.serviceRequest.findUnique({ where: { id: requestId } });
    if (!request) throw new NotFoundException('Service request not found');

    const clientProfile = await this.prisma.clientProfile.findUnique({ where: { userId } });
    const isClient = !!clientProfile && request.clientId === clientProfile.id;
    if (isClient) {
      return this.prisma.quote.findMany({
        where: { requestId },
        include: QUOTE_INCLUDE,
        orderBy: { createdAt: 'desc' },
      });
    }

    const providerIds = await this.providerContext.getProviderIdsForUser(userId);
    if (providerIds.length === 0) throw new ForbiddenException('Not authorized');
    const active = this.workspaceContext?.getForUser(userId);
    if (active?.role === 'MEMBER' && request.assignedMembershipId !== active.membershipId) {
      throw new ForbiddenException('This request is not assigned to you');
    }

    const isPinned = !!request.providerId && providerIds.includes(request.providerId);
    const hasQuote =
      (await this.prisma.quote.findFirst({
        where: { requestId, providerId: { in: providerIds } },
        select: { id: true },
      })) !== null;
    const marketVisible = await this.marketVisibleTo(request, providerIds);
    if (!isPinned && !hasQuote && !marketVisible) {
      throw new ForbiddenException('Not authorized');
    }

    return this.prisma.quote.findMany({
      where: { requestId, providerId: { in: providerIds } },
      include: QUOTE_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Every offer this client can still answer, newest first, across all requests. */
  async openForClient(userId: string) {
    const quotes = await this.prisma.quote.findMany({
      where: {
        status: 'PENDING',
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        request: { client: { userId }, status: { in: [...ACCEPTING_STATUSES] } },
      },
      include: {
        provider: { select: { businessName: true } },
        request: { select: { title: true } },
        revisions: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });
    return quotes.map((quote) => ({
      id: quote.id,
      requestId: quote.requestId,
      requestTitle: quote.request.title,
      providerName: quote.provider.businessName,
      currency: quote.currency,
      estimatedDuration: quote.estimatedDuration,
      description: quote.description,
      includedItems: quote.includedItems,
      excludedItems: quote.excludedItems,
      ...describeOffer(quote, quote.revisions[0]),
    }));
  }

  // --- Negotiation (spec §14): structured price proposals, not plain chat ---

  async proposeRevision(quoteId: string, userId: string, dto: ProposeRevisionDto) {
    const quote = await this.getQuoteOrThrow(quoteId);
    const { role } = await this.assertQuoteParticipant(quote, userId);

    if (!['PENDING'].includes(quote.status)) {
      throw new BadRequestException('This quote is no longer open for negotiation');
    }
    const request = await this.prisma.serviceRequest.findUnique({ where: { id: quote.requestId } });
    if (!request || !ACCEPTING_STATUSES.includes(request.status as AcceptingStatus)) {
      throw new BadRequestException('This request is no longer open for negotiation');
    }

    const revision = await this.prisma.quoteRevision.create({
      data: {
        quoteId,
        proposedBy: role,
        price: dto.price,
        message: dto.message,
        proposedDate: dto.proposedDate ? new Date(dto.proposedDate) : undefined,
        estimatedDuration: dto.estimatedDuration,
      },
    });

    await this.prisma.serviceRequest.update({
      where: { id: quote.requestId },
      data: { status: 'NEGOTIATING' },
    });

    const recipientUserId = role === 'CLIENT' ? await this.providerUserId(quote.providerId) : await this.requestClientUserId(quote.requestId);
    await this.notifications.notify({
      userId: recipientUserId,
      type: 'QUOTE_UPDATED',
      title: 'New price offer',
      body: `A new price of ${formatMoney(dto.price, quote.currency)} was suggested`,
      data: {
        quoteId,
        revisionId: revision.id,
        requestId: quote.requestId,
        amount: String(dto.price),
        currency: quote.currency,
        audience: role === 'CLIENT' ? 'PROVIDER' : 'CLIENT',
      },
    });
    await this.messaging.createConversationEvent({
      requestId: quote.requestId,
      providerId: quote.providerId,
      senderId: userId,
      kind: MessageKind.PRICE_OFFER,
      quoteId,
      quoteRevisionId: revision.id,
      body: dto.message ?? null,
    });

    return revision;
  }

  async respondToRevision(revisionId: string, userId: string, action: 'accept' | 'reject') {
    const revision = await this.prisma.quoteRevision.findUnique({
      where: { id: revisionId },
      include: { quote: true },
    });
    if (!revision) throw new NotFoundException('Revision not found');

    const { role } = await this.assertQuoteParticipant(revision.quote, userId);
    // You cannot accept/reject your own proposal — the other party responds.
    if (revision.proposedBy === role) {
      throw new ForbiddenException('Waiting on the other party to respond to this proposal');
    }
    if (revision.status !== 'PENDING') {
      throw new BadRequestException('This proposal has already been resolved');
    }
    // The counter-offer is only meaningful while its quote is still live.
    // Without this, a stale proposal could be accepted after the quote (and
    // the booking created from it) was already settled.
    if (revision.quote.status !== 'PENDING') {
      throw new BadRequestException('This quote is no longer open for negotiation');
    }

    if (action === 'reject') {
      const rejected = await this.prisma.quoteRevision.update({ where: { id: revisionId }, data: { status: 'REJECTED' } });
      await refreshChatCards(this.prisma, revision.quote.requestId);
      return rejected;
    }

    // Accept: this revision's price becomes the quote's price; any other
    // pending revisions on the same quote are superseded.
    const [updatedRevision] = await this.prisma.$transaction([
      this.prisma.quoteRevision.update({ where: { id: revisionId }, data: { status: 'ACCEPTED' } }),
      this.prisma.quoteRevision.updateMany({
        where: { quoteId: revision.quoteId, id: { not: revisionId }, status: 'PENDING' },
        data: { status: 'SUPERSEDED' },
      }),
      this.prisma.quote.update({
        where: { id: revision.quoteId },
        data: {
          price: revision.price,
          ...(revision.proposedDate ? { proposedDate: revision.proposedDate } : {}),
          ...(revision.estimatedDuration ? { estimatedDuration: revision.estimatedDuration } : {}),
        },
      }),
    ]);

    if (action === 'accept') {
      const proposerUserId =
        revision.proposedBy === 'CLIENT'
          ? await this.requestClientUserId(revision.quote.requestId)
          : await this.providerUserId(revision.quote.providerId);
      await this.notifications.notify({
        userId: proposerUserId,
        type: 'QUOTE_UPDATED',
        title: 'Your price offer was accepted',
        body: `${formatMoney(revision.price, revision.quote.currency)} was accepted`,
        data: {
          quoteId: revision.quoteId,
          requestId: revision.quote.requestId,
          amount: String(revision.price),
          currency: revision.quote.currency,
          audience: revision.proposedBy,
        },
      });
      await this.messaging.createConversationEvent({
        requestId: revision.quote.requestId,
        providerId: revision.quote.providerId,
        senderId: userId,
        kind: MessageKind.PRICE_OFFER,
        quoteId: revision.quoteId,
        quoteRevisionId: revisionId,
        body: revision.message ?? null,
      });
    }

    return updatedRevision;
  }

  /** `confirmedLater`: the work is already done, and the caller tells both sides itself. */
  async accept(quoteId: string, userId: string, dto: AcceptQuoteDto = {}, { confirmedLater = false } = {}) {
    const quote = await this.getQuoteOrThrow(quoteId);
    const { role } = await this.assertQuoteParticipant(quote, userId);
    await this.assertBookingAllowed(userId);
    const providerOwner = await this.prisma.provider.findUniqueOrThrow({
      where: { id: quote.providerId },
      select: { userId: true },
    });
    await this.assertBookingAllowed(providerOwner.userId);

    if (quote.status !== 'PENDING') throw new BadRequestException('Quote is not pending');
    if (quote.expiresAt && quote.expiresAt.getTime() < Date.now()) {
      await this.prisma.quote.update({ where: { id: quoteId }, data: { status: 'EXPIRED' } });
      throw new BadRequestException('This quote has expired');
    }

    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: quote.requestId },
      include: {
        service: { select: { name: true } },
        serviceOffering: { select: { title: true } },
      },
    });
    if (!request || !ACCEPTING_STATUSES.includes(request.status as AcceptingStatus)) {
      throw new BadRequestException('This request is no longer open for booking');
    }
    const clientProfile = await this.prisma.clientProfile.findUniqueOrThrow({ where: { id: request.clientId } });
    let agreedRevision: {
      id: string;
      price: Prisma.Decimal;
      status: string;
      proposedBy: string;
      proposedDate: Date | null;
      estimatedDuration: string | null;
      message: string | null;
    } | null = null;
    if (dto.revisionId) {
      const revision = await this.prisma.quoteRevision.findFirst({
        where: { id: dto.revisionId, quoteId },
      });
      if (!revision || !['PENDING', 'ACCEPTED'].includes(revision.status)) {
        throw new BadRequestException('This price offer cannot be accepted');
      }
      agreedRevision = revision;
    } else {
      agreedRevision = await this.prisma.quoteRevision.findFirst({
        where: { quoteId, status: 'ACCEPTED' },
        orderBy: { createdAt: 'desc' },
      });
    }
    // A booking needs a yes from the other side: nobody can accept their own
    // unanswered price, and a provider cannot accept their own offer.
    const ownPrice = agreedRevision
      ? agreedRevision.status === 'PENDING' && agreedRevision.proposedBy === role
      : role === 'PROVIDER';
    if (ownPrice) throw new ForbiddenException('Waiting on the other party to respond to this proposal');
    const agreedPrice = agreedRevision?.price ?? quote.price;
    const agreedDate = agreedRevision?.proposedDate ?? quote.proposedDate;
    const agreedDuration = agreedRevision?.estimatedDuration ?? quote.estimatedDuration;

    let agreementId: string | undefined;
    let conversationEvent: { conversationId: string; message: any } | null = null;
    const booking = await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      if (agreedRevision?.status === 'PENDING') {
        await tx.quoteRevision.update({ where: { id: agreedRevision.id }, data: { status: 'ACCEPTED' } });
      }
      await tx.quote.update({
        where: { id: quoteId },
        data: {
          status: 'ACCEPTED',
          price: agreedPrice,
          ...(agreedDate ? { proposedDate: agreedDate } : {}),
          ...(agreedDuration ? { estimatedDuration: agreedDuration } : {}),
        },
      });
      await tx.quote.updateMany({
        where: { requestId: quote.requestId, id: { not: quoteId }, status: 'PENDING' },
        data: { status: 'REJECTED' },
      });
      await tx.quoteRevision.updateMany({
        where: { quoteId, status: 'PENDING' },
        data: { status: 'SUPERSEDED' },
      });
      await tx.serviceRequest.update({ where: { id: quote.requestId }, data: { status: 'BOOKED' } });

      const agreedAt = new Date();
      const serviceTitle = request.serviceOffering?.title ?? request.service.name;
      const agreement = await tx.priceAgreement.create({
        data: {
          serviceRequestId: quote.requestId,
          quoteId: quote.id,
          quoteRevisionId: agreedRevision?.id,
          serviceTitle,
          requestTitle: request.title,
          finalPrice: agreedPrice,
          currency: quote.currency,
          conditions: quote.description,
          includedItems: quote.includedItems,
          excludedItems: quote.excludedItems,
          snapshot: {
            serviceTitle,
            requestTitle: request.title,
            finalPrice: String(agreedPrice),
            currency: quote.currency,
            description: quote.description,
            materials: quote.materials,
            includedItems: quote.includedItems,
            excludedItems: quote.excludedItems,
            estimatedDuration: agreedDuration,
            proposedDate: agreedDate?.toISOString() ?? null,
            place: quote.place,
            offerNote: agreedRevision?.message ?? null,
          },
          clientUserId: clientProfile.userId,
          providerUserId: providerOwner.userId,
          clientAgreedAt: agreedAt,
          providerAgreedAt: agreedAt,
          agreedAt,
        },
      });
      agreementId = agreement.id;

      const created = await tx.booking.create({
        data: {
          serviceRequestId: quote.requestId,
          quoteId: quote.id,
          agreementId: agreement.id,
          clientId: clientProfile.id,
          providerId: quote.providerId,
          status: 'ACCEPTED',
          agreedPrice,
          currency: quote.currency,
          scheduledAt: agreedDate ?? undefined,
          confirmedLater,
        },
      });
      await tx.bookingStatusHistory.create({
        data: {
          bookingId: created.id,
          toStatus: 'ACCEPTED',
          note: agreedDate
            ? `Price agreed — scheduled for ${agreedDate.toISOString().slice(0, 10)}`
            : 'Price agreed',
        },
      });

      // The other providers' chats also show that their price was not chosen.
      await refreshChatCards(tx, quote.requestId);
      conversationEvent = await this.messaging.createConversationEvent({
        requestId: quote.requestId,
        providerId: quote.providerId,
        senderId: userId,
        kind: MessageKind.PRICE_AGREEMENT,
        quoteId: quote.id,
        ...(agreedRevision?.id ? { quoteRevisionId: agreedRevision.id } : {}),
        agreementId: agreement.id,
        body: null,
        tx,
      });
      return created;
    });

    // Both sides said yes to this price, so nobody has to confirm it again.
    if (!confirmedLater) {
      try {
        await this.bookings.updateStatus(booking.id, role === 'CLIENT' ? userId : providerOwner.userId, { status: 'CONFIRMED' }, { quiet: true });
        booking.status = 'CONFIRMED';
      } catch (error) {
        // The price stays agreed and "Confirm booking" is still on the page.
        this.logger.error(`Booking ${booking.id} was not confirmed: ${(error as Error).message}`);
      }
    }

    // Assigned inside the transaction callback, which TypeScript can't see.
    const committedEvent = conversationEvent as { conversationId: string; message: any } | null;
    if (committedEvent) {
      this.messaging.publishConversationEvent(
        committedEvent.conversationId,
        committedEvent.message,
        userId,
      );
    }

    if (confirmedLater) return booking;

    const provider = await this.prisma.provider.findUniqueOrThrow({
      where: { id: quote.providerId },
      select: { businessName: true },
    });
    await this.notifications.notify({
      userId: await this.providerUserId(quote.providerId),
      type: 'QUOTE_ACCEPTED',
      title: 'Price agreed',
      body: `The price of ${formatMoney(agreedPrice, quote.currency)} was agreed. The job is booked.`,
      data: {
        quoteId,
        bookingId: booking.id,
        agreementId,
        amount: String(agreedPrice),
        currency: quote.currency,
      },
    });
    await this.notifications.notify({
      userId: await this.requestClientUserId(quote.requestId),
      type: 'BOOKING_CREATED',
      title: 'Price agreed',
      body: `You agreed to ${formatMoney(agreedPrice, quote.currency)} with ${provider.businessName}. The job is booked.`,
      data: {
        bookingId: booking.id,
        agreementId,
        amount: String(agreedPrice),
        currency: quote.currency,
        audience: 'CLIENT',
      },
    });

    await this.interactions.record(userId, 'ACCEPT_QUOTE', 'QUOTE', quoteId);
    await this.interactions.record(userId, 'CREATE_BOOKING', 'BOOKING', booking.id);

    return booking;
  }

  async reject(quoteId: string, clientUserId: string) {
    const quote = await this.getQuoteOrThrow(quoteId);
    await this.assertClientOwnsRequest(quote.requestId, clientUserId);
    if (quote.status !== 'PENDING') throw new BadRequestException('Quote is not pending');
    const updated = await this.prisma.quote.update({ where: { id: quoteId }, data: { status: 'REJECTED' } });
    await refreshChatCards(this.prisma, quote.requestId);

    await this.notifications.notify({
      userId: await this.providerUserId(quote.providerId),
      type: 'QUOTE_REJECTED',
      title: 'Your quote was declined',
      data: { quoteId },
    });

    return updated;
  }

  private async getQuoteOrThrow(id: string) {
    const quote = await this.prisma.quote.findUnique({ where: { id } });
    if (!quote) throw new NotFoundException('Quote not found');
    return quote;
  }

  private async providerOffersService(providerId: string, serviceId: string): Promise<boolean> {
    // A paused service still counts, except work we have to approve first.
    const provider = await this.prisma.provider.findUnique({
      where: { id: providerId },
      select: {
        services: {
          where: { OR: [{ isActive: true }, { service: { category: { slug: { notIn: LICENSED_CATEGORIES } } } }] },
          select: { serviceId: true },
        },
      },
    });
    if (!provider) return false;
    const wanted = await sameWork(this.prisma, [serviceId]);
    return provider.services.some((s) => wanted.includes(s.serviceId));
  }

  private async providerMatchedRequest(providerId: string, requestId: string): Promise<boolean> {
    const match = await this.prisma.serviceRequestProviderMatch.findUnique({
      where: {
        serviceRequestId_providerId: { serviceRequestId: requestId, providerId },
      },
      select: { id: true },
    });
    return match !== null;
  }

  // Is the marketplace currently open to any of these providers on this
  // request? Mirrors ServiceRequestsService.assertParticipant: a broadcast
  // request (providerId null) while OPEN, or a client-opened direct request
  // (isPublic) while it accepts quotes, both for a matching service — or a
  // provider the matcher explicitly selected for a related/similar offering.
  private async marketVisibleTo(
    request: { id: string; providerId: string | null; serviceId: string; status: string; isPublic: boolean },
    providerIds: string[],
  ): Promise<boolean> {
    if (ACCEPTING_STATUSES.includes(request.status as AcceptingStatus)) {
      const match = await this.prisma.serviceRequestProviderMatch.findFirst({
        where: { serviceRequestId: request.id, providerId: { in: providerIds } },
        select: { id: true },
      });
      if (match) return true;
    }

    const providers = await this.prisma.provider.findMany({
      where: { id: { in: providerIds } },
      select: { id: true, services: { select: { serviceId: true } } },
    });
    const wanted = await sameWork(this.prisma, [request.serviceId]);
    for (const provider of providers) {
      if (!provider.services.some((s) => wanted.includes(s.serviceId))) continue;
      if (request.isPublic && ACCEPTING_STATUSES.includes(request.status as AcceptingStatus)) return true;
      if (request.providerId === null && request.status === 'OPEN') return true;
    }
    return false;
  }

  private async assertQuoteParticipant(quote: { providerId: string; requestId: string }, userId: string) {
    if (await this.providerContext.userHasAccessToProvider(userId, quote.providerId)) {
      const active = this.workspaceContext?.getForUser(userId);
      if (active?.role === 'MEMBER') {
        const request = await this.prisma.serviceRequest.findUnique({ where: { id: quote.requestId } });
        if (request?.assignedMembershipId !== active.membershipId) {
          throw new ForbiddenException('This request is not assigned to you');
        }
      }
      return { role: 'PROVIDER' as const };
    }

    const clientProfile = await this.prisma.clientProfile.findUnique({ where: { userId } });
    const request = await this.prisma.serviceRequest.findUnique({ where: { id: quote.requestId } });
    if (clientProfile && request?.clientId === clientProfile.id) return { role: 'CLIENT' as const };

    throw new ForbiddenException('Not authorized for this quote');
  }

  private async providerUserId(providerId: string): Promise<string> {
    const provider = await this.prisma.provider.findUniqueOrThrow({ where: { id: providerId } });
    return provider.userId;
  }

  private async assertBookingAllowed(userId: string) {
    const restriction = await this.prisma.accountRestriction.findFirst({
      where: {
        userId,
        status: 'ACTIVE',
        restrictionType: RestrictionType.BOOKING_RESTRICTED,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      select: { id: true },
    });
    if (restriction) throw new ForbiddenException('This account is currently restricted from booking activity');
  }

  private async clientUserId(clientProfileId: string): Promise<string> {
    const client = await this.prisma.clientProfile.findUniqueOrThrow({ where: { id: clientProfileId } });
    return client.userId;
  }

  private async requestClientUserId(requestId: string): Promise<string> {
    const request = await this.prisma.serviceRequest.findUniqueOrThrow({ where: { id: requestId } });
    return this.clientUserId(request.clientId);
  }

  private async assertClientOwnsRequest(requestId: string, clientUserId: string) {
    const clientProfile = await this.prisma.clientProfile.findUnique({ where: { userId: clientUserId } });
    const request = await this.prisma.serviceRequest.findUnique({ where: { id: requestId } });
    if (!clientProfile || !request || request.clientId !== clientProfile.id) {
      throw new ForbiddenException('Not authorized for this request');
    }
    return clientProfile;
  }
}

function formatMoney(value: Prisma.Decimal | number | string, currency?: string | null): string {
  const amount = Number(value).toLocaleString('en-US', { maximumFractionDigits: 0 });
  return `${amount} ${currency || ''}`.trim();
}
