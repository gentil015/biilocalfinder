import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Provider } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CategoriesService } from '../categories/categories.service';
import { ALLOWED_LEAF_CATEGORY_SLUGS, isAllowedLeafCategorySlug } from '../categories/allowed-categories';
import { InteractionService } from '../personalization/interactions/interaction.service';
import { EmbeddingIndexService } from '../search/embedding/embedding-index.service';
import { ProviderContextService } from '../providers/provider-context.service';
import { STORAGE_SERVICE, StorageService, UPLOAD_PREFIX } from '../files/storage.interface';
import { CreateOfferingDto } from './dto/create-offering.dto';
import { UpdateOfferingDto } from './dto/update-offering.dto';
import { ProviderReviewService, reviewedCategories } from '../providers/provider-review.service';
import { resolvePricing } from './pricing-mode';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { NotificationsService } from '../notifications/notifications.service';

const OFFERING_INCLUDE = {
  service: { include: { category: true } },
  attributeValues: { include: { categoryAttribute: true } },
  images: { orderBy: { position: 'asc' as const } },
} as const;

interface NormalizedValueEntry {
  attributeId: string;
  attributeName: string;
  displayValue: string;
  value: {
    textValue: string | null;
    numberValue: number | null;
    booleanValue: boolean | null;
    jsonValue: string[] | null;
  };
}

// Mirrors ProvidersService.getPublicProfile and provider search: a provider an
// admin has suspended or hidden must not stay reachable through their listings.
function visibleProviderFilter() {
  return {
    // Setup finished and, where our rule asks for it, approved.
    onboardingStep: 'COMPLETED' as const,
    verificationStatus: { not: 'SUSPENDED' as const },
    user: {
      accountRestrictions: {
        none: {
          status: 'ACTIVE' as const,
          restrictionType: {
            in: [
              'PROVIDER_VISIBILITY_RESTRICTED' as const,
              'TEMPORARY_SUSPENSION' as const,
              'PERMANENT_SUSPENSION' as const,
            ],
          },
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
      },
    },
  };
}

export type AttributeValueEntry = NormalizedValueEntry['value'];

// ServiceOfferingAttributeValue.jsonValue is a nullable `Json` column, and
// Prisma rejects a raw `null` for one of those — it wants Prisma.DbNull /
// Prisma.JsonNull instead. Every one of these columns is optional and
// already defaults to SQL NULL, so the simplest correct write is to omit
// `jsonValue` entirely when there's nothing to store, and hand the array
// over as a real JSON value when there is.
function attributeValueWrite(value: AttributeValueEntry) {
  const { jsonValue, ...rest } = value;
  if (jsonValue == null) return rest;
  return { ...rest, jsonValue: jsonValue as Prisma.InputJsonValue };
}

@Injectable()
export class ServiceOfferingsService {
  constructor(
    private prisma: PrismaService,
    private categories: CategoriesService,
    private interactions: InteractionService,
    private embeddingIndex: EmbeddingIndexService,
    private providerContext: ProviderContextService,
    private subscriptions: SubscriptionsService,
    private notifications: NotificationsService,
    @Inject(STORAGE_SERVICE) private storage: StorageService,
    private review: ProviderReviewService,
  ) {}

  async create(userId: string, dto: CreateOfferingDto) {
    const provider = await this.getProvider(userId);

    const service = await this.prisma.service.findUnique({ where: { id: dto.serviceId }, include: { category: true } });
    if (!service || !service.isActive || !service.category?.isActive) throw new BadRequestException('Service not found');
    if (!isAllowedLeafCategorySlug(service.category.slug)) {
      throw new BadRequestException('Services can only be created under cleaning, plumbing, electrical, painting, or events');
    }

    const existing = await this.prisma.serviceOffering.findUnique({
      where: { providerId_serviceId: { providerId: provider.id, serviceId: dto.serviceId } },
    });
    if (existing) throw new BadRequestException('You already have an offering for this service');

    const normalizedValues = await this.validateAttributeValues(service.categoryId, dto.attributeValues ?? {});
    const images = await this.normalizeImages(dto.images);
    const pricing = resolvePricing({
      pricingMode: dto.pricingMode,
      priceType: dto.priceType,
      basePrice: dto.basePrice,
    });

    const waits = await this.waitsForApproval(provider, service.category.slug);

    const created = await this.prisma.$transaction(
      async (tx) => {
        await this.subscriptions.canPublishService(provider.id, tx);
        if (waits) await this.review.request(provider, reviewedCategories([service.category.slug]), tx);
        return tx.serviceOffering.create({
          data: {
            providerId: provider.id,
            serviceId: dto.serviceId,
            isActive: !waits,
            title: dto.title,
            description: dto.description,
            basePrice: pricing.basePrice,
            priceType: pricing.priceType,
            pricingMode: pricing.pricingMode,
            duration: dto.duration,
            availabilityNote: dto.availabilityNote,
            attributeValues: normalizedValues.length
              ? { create: normalizedValues.map((v) => ({ ...attributeValueWrite(v.value), categoryAttributeId: v.attributeId })) }
              : undefined,
            images: images.length ? { create: images } : undefined,
          },
          include: OFFERING_INCLUDE,
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    void this.embeddingIndex.enqueueReindex(created.id);
    if (provider.onboardingStep === 'VERIFICATION') {
      // The admin must see everything this profile will offer.
      await this.review.request(provider, await this.review.offeredCategories(provider.id));
    }
    if (provider.onboardingStep === 'COMPLETED' && !waits) {
      await this.notifyFavoriteClients(provider.id, provider.businessName, created.id, created.title ?? service.name);
    }
    return { ...created, awaitingApproval: waits };
  }

  // During setup nothing is public yet and finishing setup asks for approval,
  // so only a live profile can have a single service waiting.
  private async waitsForApproval(provider: Provider, categorySlug: string): Promise<boolean> {
    if (provider.onboardingStep !== 'COMPLETED' || !reviewedCategories([categorySlug]).length) return false;
    // Providers who already did this work here before the rule keep going.
    if ((await this.review.offeredCategories(provider.id)).includes(categorySlug)) return false;
    return this.review.isNeeded(provider, provider.providerType ?? 'INDIVIDUAL', [categorySlug]);
  }

  private async notifyFavoriteClients(providerId: string, providerName: string, offeringId: string, serviceName: string) {
    const favorites = await this.prisma.favorite.findMany({
      where: { providerId },
      select: { userId: true },
      take: 1000,
    });
    await this.notifications.notifyMany(favorites.map(({ userId }) => ({
      userId,
      type: 'FAVORITE_PROVIDER_UPDATE',
      title: 'A new service from {providerName}',
      body: '{providerName} added {serviceName}. See the new offering and details.',
      data: { providerId, offeringId, providerName, serviceName },
      eventKey: `provider:${providerId}:offering:${offeringId}:favorite:${userId}`,
      dedupeKey: `provider:${providerId}:offering:${offeringId}:favorite:${userId}`,
    })));
  }

  async findMine(userId: string) {
    const provider = await this.getProvider(userId);
    const [offerings, waiting] = await Promise.all([
      this.prisma.serviceOffering.findMany({
        where: { providerId: provider.id },
        include: OFFERING_INCLUDE,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.providerApplication.findFirst({
        where: { providerId: provider.id, status: 'PENDING' },
        select: { categories: true },
      }),
    ]);
    const waitingSlugs = provider.onboardingStep === 'COMPLETED' ? reviewedCategories(waiting?.categories ?? []) : [];
    return offerings.map((offering) => ({
      ...offering,
      awaitingApproval: !offering.isActive && waitingSlugs.includes(offering.service.category.slug),
    }));
  }

  async findOneForOwner(userId: string, id: string) {
    const provider = await this.getProvider(userId);
    const offering = await this.prisma.serviceOffering.findUnique({ where: { id }, include: OFFERING_INCLUDE });
    if (!offering || offering.providerId !== provider.id) throw new NotFoundException('Service offering not found');
    return offering;
  }

  async findPublic(id: string, viewerUserId?: string) {
    const offering = await this.prisma.serviceOffering.findFirst({
      where: { id, isActive: true, provider: visibleProviderFilter() },
      include: {
        ...OFFERING_INCLUDE,
        provider: {
          include: {
            user: {
              select: {
                firstName: true,
                lastName: true,
                avatarUrl: true,
                adminBadge: { select: { status: true, grantedAt: true } },
              },
            },
            adminBadge: { select: { status: true, grantedAt: true } },
            location: true,
          },
        },
      },
    });
    if (!offering) throw new NotFoundException('Service offering not found');
    if (viewerUserId) {
      await this.interactions.record(viewerUserId, 'VIEW_SERVICE', 'SERVICE_OFFERING', id);
    }
    // Contact, legal and exact-address details stay private until a booking
    // exists, exactly as on the provider profile.
    const {
      phone: _phone,
      registrationNumber: _registrationNumber,
      representativeName: _representativeName,
      location,
      ...publicProvider
    } = offering.provider;
    return {
      ...offering,
      provider: {
        ...publicProvider,
        location: location
          ? {
              id: location.id,
              label: location.label,
              city: location.city,
              country: location.country,
              latitude: Math.round(location.latitude * 100) / 100,
              longitude: Math.round(location.longitude * 100) / 100,
            }
          : null,
        adminVerified:
          offering.provider.adminBadge?.status === 'ACTIVE' ||
          offering.provider.user.adminBadge?.status === 'ACTIVE',
      },
    };
  }

  async listPublic(query: { providerId?: string; serviceId?: string; categoryId?: string; q?: string; limit?: number } = {}) {
    const limit = Math.min(Math.max(query.limit ?? 50, 1), 100);
    const q = query.q?.trim();
    const allowedLeafSlugs = [...ALLOWED_LEAF_CATEGORY_SLUGS];
    const items = await this.prisma.serviceOffering.findMany({
      where: {
        isActive: true,
        provider: visibleProviderFilter(),
        ...(query.providerId ? { providerId: query.providerId } : {}),
        ...(query.serviceId ? { serviceId: query.serviceId } : {}),
        service: {
          isActive: true,
          ...(query.categoryId ? { categoryId: query.categoryId } : {}),
          category: { isActive: true, slug: { in: allowedLeafSlugs } },
        },
        ...(q
          ? {
              OR: [
                { title: { contains: q, mode: 'insensitive' } },
                { description: { contains: q, mode: 'insensitive' } },
                { service: { name: { contains: q, mode: 'insensitive' } } },
                { provider: { businessName: { contains: q, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      include: {
        ...OFFERING_INCLUDE,
        provider: {
          select: {
            id: true,
            businessName: true,
            logoUrl: true,
            verificationStatus: true,
            availabilityStatus: true,
            rating: true,
            reviewCount: true,
            adminBadge: { select: { status: true } },
            location: { select: { city: true } },
            user: {
              select: {
                avatarUrl: true,
                adminBadge: { select: { status: true } },
              },
            },
          },
        },
      },
      orderBy: [{ provider: { rating: 'desc' } }, { updatedAt: 'desc' }],
      take: limit,
    });

    return items.map((offering) => ({
      ...offering,
      provider: {
        ...offering.provider,
        adminVerified:
          offering.provider.adminBadge?.status === 'ACTIVE' ||
          offering.provider.user.adminBadge?.status === 'ACTIVE',
      },
    }));
  }

  async listPublicSitemapEntries() {
    return this.prisma.serviceOffering.findMany({
      where: { isActive: true, provider: visibleProviderFilter(), service: { isActive: true, category: { isActive: true, slug: { in: [...ALLOWED_LEAF_CATEGORY_SLUGS] } } } },
      select: { id: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async update(userId: string, id: string, dto: UpdateOfferingDto) {
    const offering = await this.findOneForOwner(userId, id);
    const provider = await this.getProvider(userId);

    if (dto.isActive === true && !offering.isActive) {
      if (await this.waitsForApproval(provider, offering.service.category.slug)) {
        await this.review.request(provider, reviewedCategories([offering.service.category.slug]));
        throw new ConflictException('We check electrical work before clients see it. We will tell you when it is approved.');
      }
      await this.prisma.$transaction(
        async (tx) => {
          await this.subscriptions.canPublishService(provider.id, tx);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    }

    if (dto.attributeValues) {
      const normalizedValues = await this.validateAttributeValues(
        offering.service.categoryId,
        dto.attributeValues,
        { partial: true },
      );
      await this.prisma.$transaction(
        normalizedValues.map((v) =>
          this.prisma.serviceOfferingAttributeValue.upsert({
            where: {
              serviceOfferingId_categoryAttributeId: {
                serviceOfferingId: id,
                categoryAttributeId: v.attributeId,
              },
            },
            create: { serviceOfferingId: id, categoryAttributeId: v.attributeId, ...attributeValueWrite(v.value) },
            update: attributeValueWrite(v.value),
          }),
        ),
      );
    }

    if (dto.images !== undefined) {
      const images = await this.normalizeImages(dto.images);
      await this.prisma.$transaction([
        this.prisma.serviceOfferingImage.deleteMany({ where: { serviceOfferingId: id } }),
        ...(images.length
          ? [this.prisma.serviceOfferingImage.createMany({ data: images.map((img) => ({ ...img, serviceOfferingId: id })) })]
          : []),
      ]);
    }

    const pricingRequested =
      dto.pricingMode !== undefined || dto.priceType !== undefined || dto.basePrice !== undefined;
    const pricing = pricingRequested
      ? resolvePricing(
          {
            pricingMode: dto.pricingMode,
            priceType: dto.priceType,
            basePrice: dto.basePrice,
          },
          {
            pricingMode: offering.pricingMode,
            priceType: offering.priceType,
            basePrice: offering.basePrice == null ? null : Number(offering.basePrice),
          },
        )
      : null;

    const updated = await this.prisma.serviceOffering.update({
      where: { id },
      data: {
        title: dto.title,
        description: dto.description,
        ...(pricing
          ? { basePrice: pricing.basePrice, priceType: pricing.priceType, pricingMode: pricing.pricingMode }
          : {}),
        duration: dto.duration,
        availabilityNote: dto.availabilityNote,
        isActive: dto.isActive,
      },
      include: OFFERING_INCLUDE,
    });
    if (dto.title !== undefined || dto.description !== undefined) {
      void this.embeddingIndex.enqueueReindex(updated.id);
    }
    return updated;
  }

  async remove(userId: string, id: string) {
    await this.findOneForOwner(userId, id);
    await this.prisma.serviceOffering.delete({ where: { id } });
    return { success: true };
  }

  // --- Shared validation (also used by ServiceRequestsService for the
  // request-time attribute snapshot, spec §20-21) ---

  async validateAttributeValues(
    categoryId: string,
    rawValues: Record<string, unknown>,
    options: { partial?: boolean } = {},
  ): Promise<NormalizedValueEntry[]> {
    const attributes = await this.categories.getAttributesForCategory(categoryId, { publicOnly: false });
    const byId = new Map(attributes.map((a) => [a.id, a]));

    // Security (spec §26): reject any key that isn't a real, active
    // attribute belonging to THIS category — never trust attribute IDs
    // from another category or a made-up name.
    for (const key of Object.keys(rawValues)) {
      if (!byId.has(key)) {
        throw new BadRequestException(`Unknown attribute for this category: ${key}`);
      }
    }

    if (!options.partial) {
      for (const attribute of attributes) {
        if (attribute.isRequired && !(attribute.id in rawValues)) {
          throw new BadRequestException(`"${attribute.name}" is required`);
        }
      }
    }

    return Object.entries(rawValues).map(([attributeId, rawValue]) => {
      const attribute = byId.get(attributeId)!;
      const value = this.categories.validateAttributeValue(attribute, rawValue);
      return {
        attributeId,
        attributeName: attribute.name,
        displayValue: this.formatDisplayValue(value),
        value,
      };
    });
  }

  private formatDisplayValue(value: NormalizedValueEntry['value']): string {
    if (value.booleanValue !== null) return value.booleanValue ? 'Yes' : 'No';
    if (value.jsonValue !== null) return value.jsonValue.join(', ');
    if (value.numberValue !== null) return String(value.numberValue);
    return value.textValue ?? '';
  }

  private async normalizeImages(images?: { storageKey: string; url?: string }[]) {
    if (!images?.length) return [];
    const seen = new Set<string>();
    const normalized: { storageKey: string; url: string; position: number }[] = [];
    for (const [index, image] of images.entries()) {
      const storageKey = image.storageKey?.trim();
      if (!storageKey || seen.has(storageKey)) continue;
      seen.add(storageKey);
      if (!storageKey.startsWith(`${UPLOAD_PREFIX}/`) || storageKey.includes('..')) {
        throw new BadRequestException('Invalid image reference');
      }
      const stat = await this.storage.statObject(storageKey).catch(() => null);
      if (!stat) throw new BadRequestException('One or more offering images were not found. Upload them again.');
      normalized.push({ storageKey, url: this.storage.getUrl(storageKey), position: index });
    }
    return normalized;
  }

  private async getProvider(userId: string) {
    return this.providerContext.resolveForUser(userId);
  }
}
