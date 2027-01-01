import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { isNow, kigaliToday } from '../common/kigali-day';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { sameWork } from '../common/general-service';
import { refreshChatCards } from '../messaging/refresh-cards';
import { NotificationsService } from '../notifications/notifications.service';
import { InteractionService } from '../personalization/interactions/interaction.service';
import { ServiceOfferingsService } from '../service-offerings/service-offerings.service';
import { ProviderContextService } from '../providers/provider-context.service';
import { WorkspaceContextService } from '../common/workspace/workspace-context.service';
import { ProviderMatchingService } from './provider-matching.service';
import { CreateServiceRequestDto } from './dto/create-service-request.dto';
import { LICENSED_CATEGORIES } from '../providers/provider-review.service';
import { isAllowedLeafCategorySlug } from '../categories/allowed-categories';

/** Open "now" requests one client can have at the same time. */
const MOST_NOW = 3;

const REQUEST_INCLUDE = {
  service: { include: { category: true } },
  serviceOffering: true,
  // The pinned provider, when the client addressed the request to one
  // provider instead of broadcasting it: `providerId` is the governance
  // flag. A direct request is private to the client and that provider —
  // only they can view it, only they can quote it — UNLESS the client also
  // sets `isPublic`, which opens the same request to other matching
  // providers so they can compete (the pinned provider stays primary).
  provider: { select: { id: true, businessName: true } },
  // Present once the client accepts a quote, so every request surface can
  // link straight to the booking instead of asking the user to hunt for it.
  booking: { select: { id: true, status: true, scheduledAt: true, providerId: true } },
  images: true,
  location: true,
  client: { include: { user: { select: { firstName: true, lastName: true, avatarUrl: true } } } },
  assignedMembership: {
    select: {
      id: true,
      userId: true,
      role: true,
      user: { select: { firstName: true, lastName: true } },
    },
  },
  attributeSnapshots: true,
  conversations: {
    orderBy: { createdAt: 'asc' },
    select: { id: true, participants: { select: { clientId: true, providerId: true } } },
  },
} satisfies Prisma.ServiceRequestInclude;

type WithConversation = {
  conversations?: { id: string; participants: { clientId: string | null; providerId: string | null }[] }[];
};

/**
 * Replaces the raw conversation with the one thing a screen needs: the id of
 * the thread to open, and only when this viewer is actually in it. A competing
 * provider must not learn that the client is already talking to someone else.
 */
function withConversationId<T extends WithConversation>(
  request: T,
  viewer: { clientId?: string; providerIds?: string[] },
) {
  const { conversations = [], ...rest } = request;
  const mine = conversations.find((conversation) =>
    conversation.participants.some(
      (p) =>
        (!!viewer.clientId && p.clientId === viewer.clientId) ||
        (!!p.providerId && !!viewer.providerIds?.includes(p.providerId)),
    ),
  );
  return { ...rest, conversationId: mine?.id ?? null };
}

// A request can still take quotes (new ones, or negotiation on existing
// ones) in these statuses. BOOKED/CANCELLED leave the marketplace.
export const ACCEPTING_STATUSES = ['OPEN', 'QUOTED', 'NEGOTIATING'] as const;
type AcceptingStatus = (typeof ACCEPTING_STATUSES)[number];
const DECLINED_MATCH_TYPE = 'PROVIDER_DECLINED';

// Enough quote detail for a list to answer "did anyone respond yet?" and
// "what did they offer?" without pulling the full negotiation thread.
const QUOTE_SUMMARY_SELECT = {
  id: true,
  status: true,
  price: true,
  currency: true,
  proposedDate: true,
  createdAt: true,
  provider: { select: { id: true, businessName: true } },
} as const;

interface MarketRequestShape {
  id: string;
  clientId: string;
  providerId: string | null;
  serviceId: string;
  status: string;
  isPublic: boolean;
  assignedMembershipId?: string | null;
}

@Injectable()
export class ServiceRequestsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    private interactions: InteractionService,
    private offerings: ServiceOfferingsService,
    private providerContext: ProviderContextService,
    private providerMatching: ProviderMatchingService,
    private workspaceContext?: WorkspaceContextService,
  ) {}

  async create(clientUserId: string, dto: CreateServiceRequestDto) {
    const clientProfile = await this.prisma.clientProfile.findUnique({ where: { userId: clientUserId } });
    if (!clientProfile) throw new ForbiddenException('Only clients can create service requests');

    let providerId = dto.providerId;
    let serviceId = dto.serviceId;
    let selectedOffering: { id: string; serviceId: string; providerId: string; title: string | null; service: { name: string; categoryId: string } } | null = null;

    if (dto.serviceOfferingId) {
      selectedOffering = await this.prisma.serviceOffering.findUnique({
        where: { id: dto.serviceOfferingId },
        include: {
          service: { select: { name: true, categoryId: true } },
          provider: { select: { onboardingStep: true } },
        },
      }) as any;
      if (
        !selectedOffering ||
        !(selectedOffering as any).isActive ||
        (selectedOffering as any).provider.onboardingStep !== 'COMPLETED'
      ) throw new BadRequestException('Service offering not found');
      if (serviceId && selectedOffering.serviceId !== serviceId) {
        throw new BadRequestException('This offering does not match the selected service');
      }
      serviceId = selectedOffering.serviceId;
      providerId = selectedOffering.providerId;
    }

    if (!serviceId) throw new BadRequestException('serviceId or serviceOfferingId is required');

    const service = await this.prisma.service.findUnique({ where: { id: serviceId }, include: { category: true } });
    if (!service || !service.isActive || !service.category?.isActive) throw new BadRequestException('Service not found');
    // The marketplace is limited to the core categories.
    if (!isAllowedLeafCategorySlug(service.category.slug)) {
      throw new BadRequestException('We do not offer this service yet. Choose one from the list.');
    }

    if (!dto.serviceOfferingId && dto.providerId) {
      const provider = await this.prisma.provider.findUnique({ where: { id: dto.providerId } });
      if (!provider || provider.onboardingStep !== 'COMPLETED') throw new BadRequestException('Provider not found');
    }

    const normalizedValues = dto.attributeValues
      ? await this.offerings.validateAttributeValues(service.categoryId, dto.attributeValues, { partial: true })
      : [];

    // Providers must be able to trust "now", so nobody sends it all day long.
    if (dto.urgent) {
      const open = await this.prisma.serviceRequest.count({
        where: { clientId: clientProfile.id, urgent: true, createdAt: { gte: new Date(Date.now() - 24 * 60 * 60_000) }, status: { in: [...ACCEPTING_STATUSES] } },
      });
      if (open >= MOST_NOW) throw new BadRequestException('You already asked for someone now. Look at your requests, or choose another day.');
    }

    const title = dto.title?.trim() || selectedOffering?.title || service.name;
    const description =
      dto.description?.trim() ||
      dto.additionalNotes?.trim() ||
      (selectedOffering ? `Request for ${selectedOffering.title || service.name}` : `Request for ${service.name}`);

    const request = await this.prisma.serviceRequest.create({
      data: {
        clientId: clientProfile.id,
        serviceId,
        serviceOfferingId: dto.serviceOfferingId,
        providerId,
        isPublic: !!providerId && dto.isPublic === true,
        title,
        description,
        urgent: dto.urgent === true,
        preferredDate: new Date(dto.urgent ? kigaliToday() : dto.preferredDate),
        preferredTime: dto.urgent ? undefined : dto.preferredTime,
        budgetMin: dto.budgetMin,
        budgetMax: dto.budgetMax,
        additionalNotes: dto.additionalNotes,
        locationId: dto.locationId,
        locationNote: dto.locationNote,
        images: dto.images?.length
          ? { create: dto.images.map((url) => ({ url, storageKey: url })) }
          : undefined,
        attributeSnapshots: normalizedValues.length
          ? {
              create: normalizedValues.map((v) => ({
                attributeName: v.attributeName,
                attributeValue: v.displayValue,
              })),
            }
          : undefined,
      },
      include: REQUEST_INCLUDE,
    });

    // A conversation is created alongside the request so client/provider can
    // message immediately (Phase 5 wires the realtime layer on top of this).
    if (providerId) {
      await this.prisma.conversation.create({
        data: {
          serviceRequestId: request.id,
          providerId,
          participants: {
            create: [{ clientId: clientProfile.id }, { providerId }],
          },
        },
      });

      const provider = await this.prisma.provider.findUnique({ where: { id: providerId } });
      if (provider) {
        await this.notifications.notify({
          userId: provider.userId,
          type: 'NEW_SERVICE_REQUEST',
          title: request.urgent ? `Someone needs ${service.name} now` : 'New service request',
          body: title,
          data: { requestId: request.id, serviceName: service.name, ...(request.urgent ? { urgent: true } : {}) },
          eventKey: `request:${request.id}:new:${provider.userId}`,
          dedupeKey: `request:${request.id}:new:${provider.userId}`,
        });
      }
    }

    await this.notifications.notify({
      userId: clientUserId,
      type: 'SERVICE_REQUEST_SUBMITTED',
      title: 'Your request has been sent!',
      body: 'Your request for {serviceName} has been sent to the provider.',
      data: { requestId: request.id, serviceName: service.name },
      eventKey: `request:${request.id}:submitted:${clientUserId}`,
      dedupeKey: `request:${request.id}:submitted:${clientUserId}`,
    });

    await this.interactions.record(clientUserId, 'CREATE_SERVICE_REQUEST', 'SERVICE_REQUEST', request.id);

    // The marketplace-visible cases get a scored fan-out: a broadcast
    // (no pinned provider) or a direct request the client opened to
    // competition. Private direct requests only notify their one provider
    // above and never enter the matcher.
    if (!providerId || request.isPublic) {
      await this.providerMatching.enqueue(request.id);
    }

    return withConversationId(request, { clientId: clientProfile.id });
  }

  async findMine(clientUserId: string) {
    const clientProfile = await this.prisma.clientProfile.findUnique({ where: { userId: clientUserId } });
    if (!clientProfile) throw new ForbiddenException('Client profile not found');

    const requests = await this.prisma.serviceRequest.findMany({
      where: { clientId: clientProfile.id },
      include: {
        ...REQUEST_INCLUDE,
        // The client owns the request, so all quotes are theirs to compare.
        quotes: { select: QUOTE_SUMMARY_SELECT, orderBy: { createdAt: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100, // hard cap — never return unlimited records (spec §43)
    });
    return requests.map((request) => withConversationId(request, { clientId: clientProfile.id }));
  }

  // Requests explicitly addressed to this provider, plus open/broadcast
  // requests for a service the provider offers.
  async findIncoming(providerUserId: string) {
    // Was `findUnique({ where: { userId: providerUserId } })` — a
    // PrismaClientValidationError at runtime now that Provider.userId isn't
    // @unique (manual-sql/010), so this 500'd. Resolve through
    // ProviderContextService, then re-fetch by id for the `services` relation.
    const resolved = await this.providerContext.resolveForUser(providerUserId).catch(() => null);
    if (!resolved) throw new ForbiddenException('Provider profile not found');

    const provider = await this.prisma.provider.findUniqueOrThrow({
      where: { id: resolved.id },
      include: { services: { where: { OR: [{ isActive: true }, { service: { category: { slug: { notIn: LICENSED_CATEGORIES } } } }] } } },
    });

    const serviceIds = await sameWork(this.prisma, provider.services.map((s: (typeof provider.services)[number]) => s.serviceId));
    const active = this.workspaceContext?.getForUser(providerUserId);
    const memberScope = active?.role === 'MEMBER' ? { assignedMembershipId: active.membershipId } : {};

    const requests = await this.prisma.serviceRequest.findMany({
      where: {
        ...memberScope,
        providerMatches: { none: { providerId: provider.id, declinedAt: { not: null } } },
        OR: [
          // Requests explicitly addressed to this provider while they still
          // need a response. Closed direct requests drop out of the inbox
          // instead of lingering there forever (see the next clause for the
          // ones this provider actually participated in).
          { providerId: provider.id, status: { in: [...ACCEPTING_STATUSES] } },
          // A request this provider already quoted — keep it visible after
          // it is booked or cancelled so they can follow the outcome.
          { providerId: provider.id, quotes: { some: { providerId: provider.id } } },
          // The legacy broadcast marketplace: a request sent to no one in
          // particular, visible to every provider of the service while OPEN.
          { providerId: null, serviceId: { in: serviceIds }, status: 'OPEN' },
          // A direct request the client opened to competition: any other
          // provider of the service may see and quote it while it still
          // accepts quotes. The pinned provider's own copy is covered above.
          {
            providerId: { not: provider.id },
            isPublic: true,
            serviceId: { in: serviceIds },
            status: { in: [...ACCEPTING_STATUSES] },
          },
          // Providers the matcher selected for a related/similar service.
          // Persisted at match time so a notification is always actionable:
          // clicking it can open the request even when the provider does not
          // offer the exact service. Still drops out once the request stops
          // accepting quotes unless they quoted (clause above).
          {
            providerMatches: { some: { providerId: provider.id } },
            status: { in: [...ACCEPTING_STATUSES] },
          },
        ],
      },
      include: {
        ...REQUEST_INCLUDE,
        // Only this provider's own quote: competing offers stay private.
        quotes: {
          where: { providerId: provider.id },
          select: QUOTE_SUMMARY_SELECT,
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    // Someone who waits now comes first; the others keep their order.
    return requests
      .sort((a, b) => Number(isNow(b)) - Number(isNow(a)))
      .map((request) => withConversationId(request, { providerIds: [provider.id] }));
  }

  async declineForProvider(id: string, providerUserId: string) {
    const resolved = await this.providerContext.resolveForUser(providerUserId).catch(() => null);
    if (!resolved) throw new ForbiddenException('Provider profile not found');

    const provider = await this.prisma.provider.findUniqueOrThrow({
      where: { id: resolved.id },
      include: { services: { select: { serviceId: true } } },
    });
    const serviceIds = await sameWork(this.prisma, provider.services.map((s) => s.serviceId));
    const active = this.workspaceContext?.getForUser(providerUserId);
    const memberScope = active?.role === 'MEMBER' ? { assignedMembershipId: active.membershipId } : {};

    const request = await this.prisma.serviceRequest.findFirst({
      where: {
        id,
        ...memberScope,
        OR: [
          { providerId: provider.id },
          { providerId: null, serviceId: { in: serviceIds } },
          { providerId: { not: provider.id }, isPublic: true, serviceId: { in: serviceIds } },
          { providerMatches: { some: { providerId: provider.id } } },
        ],
      },
      select: { id: true, status: true },
    });
    if (!request) throw new NotFoundException('Service request not found');
    // Declining hides the request from this provider for good, so it must not
    // be possible once the client has accepted and a job is agreed.
    if (!ACCEPTING_STATUSES.includes(request.status as AcceptingStatus)) {
      throw new BadRequestException('This request is already settled and can no longer be declined');
    }

    await this.prisma.serviceRequestProviderMatch.upsert({
      where: {
        serviceRequestId_providerId: {
          serviceRequestId: id,
          providerId: provider.id,
        },
      },
      create: {
        serviceRequestId: id,
        providerId: provider.id,
        score: 0,
        matchType: DECLINED_MATCH_TYPE,
        declinedAt: new Date(),
      },
      update: {
        score: 0,
        matchType: DECLINED_MATCH_TYPE,
        declinedAt: new Date(),
      },
    });

    return { ok: true };
  }

  async findOne(id: string, userId: string) {
    const request = await this.prisma.serviceRequest.findUnique({ where: { id }, include: REQUEST_INCLUDE });
    if (!request) throw new NotFoundException('Service request not found');
    await this.assertParticipant(request, userId);
    const [clientProfile, providerIds] = await Promise.all([
      this.prisma.clientProfile.findUnique({ where: { userId }, select: { id: true } }),
      this.providerContext.getProviderIdsForUser(userId),
    ]);
    return withConversationId(request, { clientId: clientProfile?.id, providerIds });
  }

  async getNegotiation(id: string, userId: string) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id },
      include: {
        ...REQUEST_INCLUDE,
        quotes: {
          include: {
            provider: { select: { id: true, businessName: true, logoUrl: true, rating: true, reviewCount: true, user: { select: { avatarUrl: true } } } },
            revisions: { orderBy: { createdAt: 'asc' } },
            attachments: true,
          },
          orderBy: { createdAt: 'desc' },
        },
        booking: true,
        agreement: true,
      },
    });
    if (!request) throw new NotFoundException('Service request not found');
    await this.assertParticipant(request, userId);

    const clientProfile = await this.prisma.clientProfile.findUnique({ where: { userId } });
    const isClient = !!clientProfile && request.clientId === clientProfile.id;
    const providerIds = isClient ? [] : await this.providerContext.getProviderIdsForUser(userId);

    const quotes = request.quotes
      .filter((q) => isClient || providerIds.includes(q.providerId))
      .map((q) => ({
        ...q,
        revisions: q.revisions ?? [],
      }));

    return {
      request: {
        id: request.id,
        status: request.status,
        title: request.title,
        description: request.description,
        preferredDate: request.preferredDate,
        preferredTime: request.preferredTime,
        additionalNotes: request.additionalNotes,
        budgetMin: request.budgetMin,
        budgetMax: request.budgetMax,
        service: request.service,
        serviceOffering: request.serviceOffering,
        provider: request.provider,
        location: request.location,
        locationNote: request.locationNote,
        images: request.images,
        attributeSnapshots: request.attributeSnapshots,
      },
      quotes,
      booking: request.booking,
      agreement: request.agreement,
      viewerRole: isClient ? 'CLIENT' : 'PROVIDER',
    };
  }

  async cancel(id: string, clientUserId: string) {
    const clientProfile = await this.prisma.clientProfile.findUnique({ where: { userId: clientUserId } });
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id },
      include: { quotes: { select: { providerId: true } } },
    });
    if (!request || !clientProfile || request.clientId !== clientProfile.id) {
      throw new NotFoundException('Service request not found');
    }
    if (!ACCEPTING_STATUSES.includes(request.status as AcceptingStatus)) {
      throw new BadRequestException('This request can no longer be cancelled');
    }

    // Cancelling strands nobody: pending quotes are closed with the request,
    // and every provider who was addressed or already quoted is told why the
    // conversation stopped instead of silently disappearing from their inbox.
    const providerIds = [
      ...new Set<string>([
        ...(request.providerId ? [request.providerId] : []),
        ...request.quotes.map((q) => q.providerId),
      ]),
    ];

    const [updated] = await this.prisma.$transaction([
      this.prisma.serviceRequest.update({
        where: { id },
        data: { status: 'CANCELLED' },
        include: REQUEST_INCLUDE,
      }),
      this.prisma.quote.updateMany({
        where: { requestId: id, status: 'PENDING' },
        data: { status: 'REJECTED' },
      }),
      refreshChatCards(this.prisma, id),
    ]);

    if (providerIds.length > 0) {
      const providers = await this.prisma.provider.findMany({
        where: { id: { in: providerIds } },
        select: { userId: true },
      });
      const userIds = [
        ...new Set<string>(
          providers.flatMap((provider) =>
            typeof provider.userId === 'string' ? [provider.userId] : [],
          ),
        ),
      ];
      await Promise.all(
        userIds.map((userId) =>
          this.notifications.notify({
            userId,
            type: 'QUOTE_REJECTED',
            title: 'Request cancelled',
            body: `The client cancelled "${request.title}".`,
            data: { requestId: id },
          }),
        ),
      );
    }

    return withConversationId(updated, { clientId: clientProfile.id });
  }

  // Opens or closes the competition on a direct (pinned) request. Client
  // only. Broadcast requests have no pinned provider to open against, and
  // requests that stopped accepting quotes are frozen as they are.
  async setPrivacy(id: string, clientUserId: string, isPublic: boolean) {
    const clientProfile = await this.prisma.clientProfile.findUnique({ where: { userId: clientUserId } });
    const request = await this.prisma.serviceRequest.findUnique({ where: { id } });
    if (!request || !clientProfile || request.clientId !== clientProfile.id) {
      throw new NotFoundException('Service request not found');
    }
    if (!request.providerId) {
      throw new BadRequestException('This request is already open to all matching providers');
    }
    if (!ACCEPTING_STATUSES.includes(request.status as AcceptingStatus)) {
      throw new BadRequestException('This request can no longer be changed');
    }

    const wasPublic = request.isPublic;
    const updated = await this.prisma.serviceRequest.update({
      where: { id },
      data: { isPublic },
      include: REQUEST_INCLUDE,
    });

    // Opening a previously private direct request is exactly the moment new
    // providers first become eligible, so run the matcher then — not just at
    // creation time. The matcher's own notification guard prevents the
    // pinned provider from being told twice.
    if (isPublic && !wasPublic) {
      await this.providerMatching.enqueue(id);
    } else if (!isPublic) {
      // Closing competition must also revoke the durable matcher grants.
      // Otherwise a previously matched related-category provider would keep
      // seeing (and quoting) a request that is private again.
      await this.prisma.serviceRequestProviderMatch.deleteMany({ where: { serviceRequestId: id } });
    }

    return withConversationId(updated, { clientId: clientProfile.id });
  }

  // Who may view a request: its client, the pinned provider, a provider the
  // marketplace is currently open to (a matching service + accepting status),
  // or a provider who already has a quote on it (so closing the competition
  // never strands a provider mid-negotiation).
  private async assertParticipant(request: MarketRequestShape, userId: string) {
    const clientProfile = await this.prisma.clientProfile.findUnique({ where: { userId } });
    if (clientProfile && request.clientId === clientProfile.id) return;

    const providerIds = await this.providerContext.getProviderIdsForUser(userId);
    if (providerIds.length === 0) throw new ForbiddenException('Not authorized to view this request');

    const active = this.workspaceContext?.getForUser(userId);
    if (active?.role === 'MEMBER' && request.assignedMembershipId !== active.membershipId) {
      throw new ForbiddenException('This request is not assigned to you');
    }

    if (request.providerId && providerIds.includes(request.providerId)) return;

    const hasQuote =
      (await this.prisma.quote.findFirst({
        where: { requestId: request.id, providerId: { in: providerIds } },
        select: { id: true },
      })) !== null;
    if (hasQuote) return;

    // View-only grant for matcher-selected providers. Kept even after the
    // request stops accepting quotes so a notification click never lands on
    // a 403; quoting is separately blocked by status. Closing competition on
    // a direct request deletes these rows, so privacy is still revocable.
    const hasMatch =
      (await this.prisma.serviceRequestProviderMatch.findFirst({
        where: { serviceRequestId: request.id, providerId: { in: providerIds } },
        select: { id: true },
      })) !== null;
    if (hasMatch) return;

    if (await this.providerHasMarketplaceAccess(request, providerIds)) return;

    throw new ForbiddenException('Not authorized to view this request');
  }

  // Can any of this user's providers see the request as a marketplace
  // participant? They must actually serve the requested service, and the
  // request must currently be public to it: a broadcast (providerId null)
  // while OPEN, or a client-opened direct request while it accepts quotes.
  private async providerHasMarketplaceAccess(
    request: MarketRequestShape,
    providerIds: string[],
  ): Promise<boolean> {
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
}
