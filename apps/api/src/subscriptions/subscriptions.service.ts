import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma, ProviderType, SubscriptionStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderContextService } from '../providers/provider-context.service';
import { AuditLogService } from '../common/services/audit-log.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ManagePlanDto } from './dto/manage-plan.dto';
import { FEATURE_KEYS, FeatureKey, PLAN_FEATURES, PlanForRules, PlanRule, RuleValue, rulesForPlan } from './plan-rules';
import { runInBackground } from '../common/utils/background';

type PortfolioMediaKind = 'IMAGE' | 'VIDEO';

const PORTFOLIO_MEDIA_LIMITS: Record<
  PortfolioMediaKind,
  { featureKey: string; fallbackField: 'maxPortfolioImages' | 'maxPortfolioVideos'; noun: string }
> = {
  IMAGE: { featureKey: 'max_portfolio_images', fallbackField: 'maxPortfolioImages', noun: 'photo' },
  VIDEO: { featureKey: 'max_portfolio_videos', fallbackField: 'maxPortfolioVideos', noun: 'video' },
};

@Injectable()
export class SubscriptionsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SubscriptionsService.name);
  private expiryTimer?: NodeJS.Timeout;

  constructor(
    private prisma: PrismaService,
    private providerContext: ProviderContextService,
    private auditLog: AuditLogService,
    private notifications: NotificationsService,
  ) {}

  onModuleInit() {
    const sweep = () =>
      runInBackground(this.logger, 'Expiring subscriptions', () => this.expireSubscriptions());
    sweep();
    this.expiryTimer = setInterval(sweep, 60 * 60 * 1000);
  }

  onModuleDestroy() {
    if (this.expiryTimer) clearInterval(this.expiryTimer);
  }

  async ensureFreeSubscription(providerId: string) {
    const provider = await this.prisma.provider.findUnique({ where: { id: providerId }, select: { providerType: true } });
    if (!provider) throw new NotFoundException('Provider profile not found');
    const existing = await this.prisma.providerSubscription.findFirst({
      where: { providerId, status: 'ACTIVE' },
      include: { plan: true },
    });
    if (existing) return existing;

    const providerType = provider.providerType ?? 'INDIVIDUAL';
    const freePlan = await this.findDefaultFreePlan(providerType);
    if (!freePlan) throw new NotFoundException('The default Free plan is not configured');

    return this.prisma.$transaction(async (tx) => {
      const active = await tx.providerSubscription.findFirst({ where: { providerId, status: 'ACTIVE' } });
      if (active) return tx.providerSubscription.findUnique({ where: { id: active.id }, include: { plan: true } });
      const subscription = await tx.providerSubscription.create({
        data: {
          providerId,
          planId: freePlan.id,
          status: 'ACTIVE',
          startDate: new Date(),
          autoRenew: false,
        },
        include: { plan: true },
      });
      await tx.subscriptionHistory.create({
        data: {
          providerId,
          subscriptionId: subscription.id,
          newPlanId: freePlan.id,
          action: 'INITIAL_SUBSCRIPTION',
          reason: 'Automatic Free plan assignment',
        },
      });
      await tx.provider.update({ where: { id: providerId }, data: { subscriptionStatus: 'ACTIVE' } });
      return subscription;
    });
  }

  async getProviderSubscription(providerId: string) {
    return this.ensureFreeSubscription(providerId);
  }

  async getProviderPlan(providerId: string) {
    const subscription = await this.getProviderSubscription(providerId);
    return subscription.plan;
  }

  // --- What a plan allows (see plan-rules.ts) ---

  async rulesFor(providerId: string): Promise<{ planName: string; rules: PlanRule[] }> {
    const subscription = await this.ensureFreeSubscription(providerId);
    const plan = await this.prisma.subscriptionPlan.findUniqueOrThrow({
      where: { id: subscription.planId },
      include: { entitlements: true },
    });
    return { planName: titleCase(plan.name), rules: rulesForPlan(plan) };
  }

  /** Throws a 403 with a sentence the provider can act on. */
  async assertFeature(providerId: string, key: FeatureKey): Promise<void> {
    const { planName, rules } = await this.rulesFor(providerId);
    const rule = rules.find((item) => item.key === key);
    if (!rule) throw new ForbiddenException('This is not available for your kind of business');
    if (!rule.allowed) {
      throw new ForbiddenException(`${PLAN_FEATURES[key].noun} is not in your ${planName} plan. Choose a bigger plan to use it.`);
    }
  }

  /** `used` is how many exist now; adding one more must stay within the plan. */
  async assertWithinLimit(providerId: string, key: FeatureKey, used: number): Promise<void> {
    const { planName, rules } = await this.rulesFor(providerId);
    const rule = rules.find((item) => item.key === key);
    if (!rule) throw new ForbiddenException('This is not available for your kind of business');
    if (rule.limit !== null && used >= rule.limit) {
      throw new ForbiddenException(
        `Your ${planName} plan allows ${rule.limit} ${PLAN_FEATURES[key].noun}. Choose a bigger plan to add more.`,
      );
    }
  }

  /** Admin: change what one plan allows. Unknown or unsuitable keys are refused. */
  async updatePlanRules(adminId: string, planId: string, changes: Record<string, unknown>) {
    const plan = await this.prisma.subscriptionPlan.findUnique({ where: { id: planId }, include: { entitlements: true } });
    if (!plan) throw new NotFoundException('Plan not found');
    const entries = Object.entries(changes ?? {});
    for (const [key, value] of entries) {
      const feature = FEATURE_KEYS.includes(key as FeatureKey) ? PLAN_FEATURES[key as FeatureKey] : undefined;
      if (!feature?.values[plan.workspaceType]) throw new BadRequestException(`${key} does not exist for this kind of provider`);
      const valid =
        feature.kind === 'switch'
          ? typeof value === 'boolean'
          : value === null || (Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 10_000);
      if (!valid) throw new BadRequestException(`${key} has a value that is not allowed`);
    }
    await this.prisma.$transaction(
      entries.map(([featureKey, raw]) => {
        const value = raw as RuleValue;
        const data = {
          enabled: typeof value === 'boolean' ? value : value !== 0,
          numericValue: typeof value === 'number' ? value : null,
        };
        return this.prisma.planEntitlement.upsert({
          where: { planId_featureKey: { planId, featureKey } },
          update: data,
          create: { planId, featureKey, ...data },
        });
      }),
    );
    await this.auditLog.log(adminId, 'SUBSCRIPTION_PLAN_RULES_UPDATED', 'SubscriptionPlan', planId, changes);
    return this.withRules(await this.prisma.subscriptionPlan.findUniqueOrThrow({ where: { id: planId }, include: { entitlements: true } }));
  }

  private withRules<T extends PlanForRules>(plan: T): T & { rules: PlanRule[] } {
    return { ...plan, rules: rulesForPlan(plan) };
  }

  async plans(providerType?: ProviderType) {
    const plans = await this.prisma.subscriptionPlan.findMany({
      where: { isActive: true, ...(providerType ? { workspaceType: providerType } : {}) },
      include: { entitlements: true },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return plans.map((plan) => this.withRules(plan));
  }

  /** Every plan, hidden ones included, so an administrator can bring one back. */
  async allPlans() {
    const plans = await this.prisma.subscriptionPlan.findMany({
      include: { entitlements: true },
      orderBy: [{ workspaceType: 'asc' }, { displayOrder: 'asc' }],
    });
    return plans.map((plan) => this.withRules(plan));
  }

  async listAdminSubscriptions(query: {
    search?: string;
    status?: string;
    providerType?: string;
    billingIssues?: string;
    page?: string;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = 20;
    const now = new Date();
    const expiringBy = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const term = query.search?.trim();
    const where: Prisma.ProviderSubscriptionWhereInput = {
      ...(query.status ? { status: query.status as SubscriptionStatus } : {}),
      ...(query.providerType ? { provider: { providerType: query.providerType as ProviderType } } : {}),
      ...(query.billingIssues === 'true'
        ? { transactions: { some: { paymentStatus: { in: ['PENDING', 'FAILED'] } } } }
        : {}),
      ...(term
        ? {
            provider: {
              ...(query.providerType ? { providerType: query.providerType as ProviderType } : {}),
              OR: [
                { businessName: { contains: term, mode: 'insensitive' } },
                { user: { firstName: { contains: term, mode: 'insensitive' } } },
                { user: { lastName: { contains: term, mode: 'insensitive' } } },
                { user: { email: { contains: term, mode: 'insensitive' } } },
              ],
            },
          }
        : {}),
    };
    const billingIssueWhere: Prisma.ProviderSubscriptionWhereInput = {
      transactions: { some: { paymentStatus: { in: ['PENDING', 'FAILED'] } } },
    };

    const [items, total, active, pastDue, expiringSoon, billingIssues] = await this.prisma.$transaction([
      this.prisma.providerSubscription.findMany({
        where,
        include: {
          provider: {
            select: {
              id: true,
              businessName: true,
              providerType: true,
              subscriptionStatus: true,
              user: { select: { firstName: true, lastName: true, email: true } },
            },
          },
          plan: { select: { id: true, name: true, workspaceType: true, price: true, currency: true, billingInterval: true } },
          transactions: {
            select: { id: true, amount: true, currency: true, paymentProvider: true, paymentStatus: true, createdAt: true },
            orderBy: { createdAt: 'desc' },
            take: 5,
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.providerSubscription.count({ where }),
      this.prisma.providerSubscription.count({ where: { status: 'ACTIVE' } }),
      this.prisma.providerSubscription.count({ where: { status: 'PAST_DUE' } }),
      this.prisma.providerSubscription.count({
        where: {
          status: 'ACTIVE',
          OR: [
            { renewalDate: { gte: now, lte: expiringBy } },
            { endDate: { gte: now, lte: expiringBy } },
          ],
        },
      }),
      this.prisma.providerSubscription.count({ where: billingIssueWhere }),
    ]);

    return { items, total, page, limit, stats: { active, pastDue, expiringSoon, billingIssues } };
  }

  async me(userId: string) {
    const provider = await this.providerContext.resolveForUser(userId);
    const subscription = await this.ensureFreeSubscription(provider.id);
    return this.prisma.providerSubscription.findUnique({
      where: { id: subscription.id },
      include: { plan: { include: { entitlements: true } }, transactions: { orderBy: { createdAt: 'desc' } } },
    });
  }

  async usage(userId: string) {
    const provider = await this.providerContext.resolveForUser(userId);
    const subscription = await this.ensureFreeSubscription(provider.id);
    const [plan, published, portfolioImages, portfolioVideos] = await Promise.all([
      this.prisma.subscriptionPlan.findUnique({
        where: { id: subscription.planId },
        include: { entitlements: true },
      }),
      this.prisma.serviceOffering.count({ where: { providerId: provider.id, isActive: true } }),
      this.portfolioMediaCount(provider.id, 'IMAGE'),
      this.portfolioMediaCount(provider.id, 'VIDEO'),
    ]);
    if (!plan) throw new NotFoundException('Subscription plan not found');

    const serviceLimit = this.planNumericLimit(plan, 'max_active_services', plan.maxServices);
    const imageLimit = this.portfolioMediaLimit(plan, 'IMAGE');
    const videoLimit = this.portfolioMediaLimit(plan, 'VIDEO');

    return {
      plan,
      publishedServices: published,
      remainingServiceSlots: serviceLimit == null ? null : Math.max(serviceLimit - published, 0),
      maxActiveServices: serviceLimit,
      portfolioImages,
      maxPortfolioImages: imageLimit,
      remainingPortfolioImageSlots: imageLimit == null ? null : Math.max(imageLimit - portfolioImages, 0),
      portfolioVideos,
      maxPortfolioVideos: videoLimit,
      remainingPortfolioVideoSlots: videoLimit == null ? null : Math.max(videoLimit - portfolioVideos, 0),
    };
  }

  async history(userId: string) {
    const provider = await this.providerContext.resolveForUser(userId);
    await this.ensureFreeSubscription(provider.id);
    return this.prisma.subscriptionHistory.findMany({
      where: { providerId: provider.id },
      include: { previousPlan: true, newPlan: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async checkEntitlement(providerId: string, featureKey: string): Promise<boolean> {
    const subscription = await this.ensureFreeSubscription(providerId);
    const entitlement = await this.prisma.planEntitlement.findUnique({
      where: { planId_featureKey: { planId: subscription.planId, featureKey } },
    });
    return entitlement?.enabled ?? this.featureFallback(subscription.plan.features, featureKey);
  }

  async numericEntitlement(providerIdOrPlanId: string, featureKey: string, fallback?: number | null): Promise<number | null> {
    const entitlement = await this.prisma.planEntitlement.findFirst({
      where: {
        featureKey,
        OR: [{ planId: providerIdOrPlanId }, { plan: { subscriptions: { some: { providerId: providerIdOrPlanId, status: 'ACTIVE' } } } }],
      },
      orderBy: { plan: { displayOrder: 'asc' } },
    });
    if (entitlement) return entitlement.numericValue;
    return fallback ?? null;
  }

  private portfolioMediaCount(providerId: string, mediaType: PortfolioMediaKind) {
    return this.prisma.portfolioImage.count({
      where: { mediaType, portfolio: { providerId } },
    });
  }

  private portfolioMediaLimit(
    plan: {
      maxPortfolioImages: number | null;
      maxPortfolioVideos: number | null;
      entitlements: Array<{ featureKey: string; numericValue: number | null }>;
    },
    mediaType: PortfolioMediaKind,
  ) {
    const config = PORTFOLIO_MEDIA_LIMITS[mediaType];
    return this.planNumericLimit(plan, config.featureKey, plan[config.fallbackField]);
  }

  private planNumericLimit(
    plan: { entitlements: Array<{ featureKey: string; numericValue: number | null }> },
    featureKey: string,
    fallback?: number | null,
  ) {
    const entitlement = plan.entitlements.find((item) => item.featureKey === featureKey);
    return entitlement?.numericValue ?? fallback ?? null;
  }

  async canPublishService(providerId: string, tx?: Prisma.TransactionClient) {
    const db = tx ?? this.prisma;
    const subscription = await this.ensureFreeSubscription(providerId);
    const plan = await db.subscriptionPlan.findUnique({
      where: { id: subscription.planId },
      include: { entitlements: true },
    });
    if (!plan) throw new NotFoundException('Subscription plan not found');
    const entitlement = plan.entitlements.find((item) => item.featureKey === 'max_active_services');
    const limit = entitlement?.numericValue ?? plan.maxServices;
    const published = await db.serviceOffering.count({ where: { providerId, isActive: true } });
    if (limit != null && published >= limit) {
      throw new BadRequestException(
        `Your ${plan.name} plan allows ${limit} active services. Upgrade your plan to publish more.`,
      );
    }
    return { subscription, plan, published, remaining: limit == null ? null : limit - published };
  }

  /**
   * Plan enforcement for portfolio media. Photos and videos have separate
   * allowances so a FREE plan can include photos while excluding video.
   * `count` lets a before/after pair reserve both of its photo slots up front
   * instead of leaving half a pair behind when only one slot was free.
   */
  async assertCanAddPortfolioMedia(
    providerId: string,
    mediaType: PortfolioMediaKind,
    count = 1,
    tx?: Prisma.TransactionClient,
  ) {
    const db = tx ?? this.prisma;
    const subscription = await this.ensureFreeSubscription(providerId);
    const plan = await db.subscriptionPlan.findUnique({
      where: { id: subscription.planId },
      include: { entitlements: true },
    });
    if (!plan) throw new NotFoundException('Subscription plan not found');

    const limit = this.portfolioMediaLimit(plan, mediaType);
    const used = await db.portfolioImage.count({
      where: { mediaType, portfolio: { providerId } },
    });

    if (limit != null && used + count > limit) {
      const { noun } = PORTFOLIO_MEDIA_LIMITS[mediaType];
      const label = limit === 1 ? noun : `${noun}s`;
      if (limit === 0) {
        throw new BadRequestException(
          `Your ${plan.name} plan does not include portfolio ${label}. Upgrade your plan to add ${label}.`,
        );
      }
      throw new BadRequestException(
        `Your ${plan.name} plan allows ${limit} portfolio ${label}. Upgrade your plan to add more.`,
      );
    }

    return { subscription, plan, used, limit, remaining: limit == null ? null : Math.max(limit - used, 0) };
  }

  /** How many more work photos the plan allows; null means no limit. */
  async portfolioPhotoRoom(providerId: string): Promise<number | null> {
    const { planId } = await this.ensureFreeSubscription(providerId);
    const [plan, used] = await Promise.all([
      this.prisma.subscriptionPlan.findUnique({ where: { id: planId }, include: { entitlements: true } }),
      this.portfolioMediaCount(providerId, 'IMAGE'),
    ]);
    const limit = plan && this.portfolioMediaLimit(plan, 'IMAGE');
    return limit == null ? null : Math.max(limit - used, 0);
  }

  async expireSubscriptions() {
    const now = new Date();
    const expired = await this.prisma.providerSubscription.findMany({
      where: { status: 'ACTIVE', endDate: { not: null, lt: now } },
      include: { plan: true },
    });
    for (const subscription of expired) {
      await this.prisma.$transaction(async (tx) => {
        const claimed = await tx.providerSubscription.updateMany({
          where: { id: subscription.id, status: 'ACTIVE', endDate: { lt: now } },
          data: { status: 'EXPIRED', updatedAt: now },
        });
        if (claimed.count !== 1) return;
        const provider = await tx.provider.findUnique({ where: { id: subscription.providerId }, select: { providerType: true, userId: true } });
        const free = await this.findDefaultFreePlan(provider?.providerType ?? 'INDIVIDUAL', tx);
        if (!free) return;
        await tx.providerSubscription.create({
          data: {
            providerId: subscription.providerId,
            planId: free.id,
            status: 'ACTIVE',
            startDate: now,
            autoRenew: false,
          },
        });
        const limit = await this.numericEntitlementForPlan(tx, free.id, 'max_active_services', free.maxServices);
        if (limit != null) {
          const excess = await tx.serviceOffering.findMany({
            where: { providerId: subscription.providerId, isActive: true },
            orderBy: [{ updatedAt: 'desc' }],
            select: { id: true },
          });
          if (excess.length > limit) {
            await tx.serviceOffering.updateMany({
              where: { id: { in: excess.slice(limit).map((item) => item.id) } },
              data: { isActive: false },
            });
          }
        }
        await tx.provider.update({ where: { id: subscription.providerId }, data: { subscriptionStatus: 'ACTIVE' } });
        await tx.subscriptionHistory.create({
          data: {
            providerId: subscription.providerId,
            previousPlanId: subscription.planId,
            newPlanId: free.id,
            action: 'EXPIRATION',
            reason: 'Subscription expired; automatically moved to Free',
            effectiveAt: now,
          },
        });

        // Notify only for paid plans (Free must never get paid-expiry reminders).
        const wasPaid = (subscription.plan?.name || '').toUpperCase() !== 'FREE' && Number(subscription.plan?.price ?? 0) > 0;
        if (wasPaid && provider?.userId) {
          await this.notifications.notify({
            userId: provider.userId,
            type: 'SUBSCRIPTION_EXPIRED',
            title: 'Subscription expired',
            body: `Your ${subscription.plan?.name ?? 'paid'} plan has expired. You are now on the Free plan.`,
            data: { subscriptionId: subscription.id, planName: subscription.plan?.name ?? null },
            eventKey: `subscription:${subscription.id}:expired`,
            dedupeKey: `subscription:${subscription.id}:expired`,
          });
          await tx.providerSubscription.updateMany({ where: { id: subscription.id, expiredNoticeSentAt: null }, data: { expiredNoticeSentAt: now } });
        }
      });
    }
  }

  async requestUpgrade(userId: string, planId: string) {
    const provider = await this.providerContext.resolveForUser(userId);
    const current = await this.ensureFreeSubscription(provider.id);
    const plan = await this.prisma.subscriptionPlan.findUnique({ where: { id: planId } });
    if (!plan || !plan.isActive) throw new BadRequestException('This plan is not available');
    if (plan.workspaceType !== provider.providerType) throw new BadRequestException('This plan does not match your workspace type');
    if (plan.id === current.planId) throw new BadRequestException('You are already subscribed to this plan');
    return { providerId: provider.id, currentPlanId: current.planId, plan };
  }

  async requestDowngrade(userId: string, planId: string) {
    const provider = await this.providerContext.resolveForUser(userId);
    const current = await this.ensureFreeSubscription(provider.id);
    const plan = await this.prisma.subscriptionPlan.findUnique({ where: { id: planId } });
    if (!plan || !plan.isActive) throw new BadRequestException('This plan is not available');
    if (plan.id === current.planId) throw new BadRequestException('You are already subscribed to this plan');
    await this.recordPlanChange(
      provider.id,
      current.id,
      current.planId,
      plan.id,
      'DOWNGRADE',
      'Downgrade requested; changes take effect at the end of the active period',
    );
    return {
      providerId: provider.id,
      effectiveAt: current.endDate ?? null,
      requestedPlan: plan,
    };
  }

  async recordPlanChange(
    providerId: string,
    subscriptionId: string,
    previousPlanId: string,
    newPlanId: string,
    action: 'UPGRADE' | 'DOWNGRADE' | 'RENEWAL' | 'ADMIN_CHANGE' | 'CANCELLATION',
    reason?: string,
  ) {
    await this.prisma.subscriptionHistory.create({
      data: { providerId, subscriptionId, previousPlanId, newPlanId, action, reason, effectiveAt: new Date() },
    });
  }

  async changeProviderPlan(
    adminId: string,
    providerId: string,
    planId: string,
    status: SubscriptionStatus,
    endDate?: Date,
  ) {
    const plan = await this.prisma.subscriptionPlan.findUnique({ where: { id: planId } });
    if (!plan || !plan.isActive) throw new BadRequestException('Plan not found or inactive');
    const provider = await this.prisma.provider.findUnique({ where: { id: providerId } });
    if (!provider) throw new NotFoundException('Provider not found');
    if (plan.workspaceType !== provider.providerType) throw new BadRequestException('Plan type mismatch');

    return this.prisma.$transaction(async (tx) => {
      const current = await tx.providerSubscription.findFirst({ where: { providerId, status: 'ACTIVE' } });
      if (current) {
        await tx.providerSubscription.update({
          where: { id: current.id },
          data: { status: status === 'ACTIVE' ? 'CANCELLED' : status, cancelledAt: status === 'ACTIVE' ? new Date() : undefined },
        });
      }
      const subscription = await tx.providerSubscription.create({
        data: { providerId, planId, status, endDate, startDate: new Date(), autoRenew: false },
      });
      await tx.subscriptionHistory.create({
        data: {
          providerId,
          subscriptionId: subscription.id,
          previousPlanId: current?.planId,
          newPlanId: planId,
          action: 'ADMIN_CHANGE',
          reason: 'Administrative plan assignment',
        },
      });
      await tx.provider.update({
        where: { id: providerId },
        data: { subscriptionStatus: status },
      });
      await this.auditLog.log(adminId, 'SUBSCRIPTION_ADMIN_CHANGE', 'Provider', providerId, { planId, status, endDate });
      return subscription;
    });
  }

  async createPlan(adminId: string, dto: ManagePlanDto) {
    if (!dto.workspaceType || !dto.name) throw new BadRequestException('workspaceType and name are required');
    if (dto.isDefault) {
      await this.prisma.subscriptionPlan.updateMany({
        where: { workspaceType: dto.workspaceType, isDefault: true },
        data: { isDefault: false },
      });
    }
    const plan = await this.prisma.subscriptionPlan.create({
      data: {
        workspaceType: dto.workspaceType,
        name: dto.name,
        slug: dto.slug ?? dto.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        description: dto.description,
        price: dto.price ?? 0,
        currency: 'RWF',
        billingInterval: 'MONTHLY',
        isActive: dto.isActive ?? true,
        isDefault: dto.isDefault ?? false,
        displayOrder: dto.displayOrder ?? 99,
        maxServices: dto.maxServices,
        maxPortfolioImages: dto.maxPortfolioImages,
        maxPortfolioVideos: dto.maxPortfolioVideos,
      },
    });
    await this.syncNumericEntitlements(plan.id, dto);
    await this.auditLog.log(adminId, 'SUBSCRIPTION_PLAN_CREATED', 'SubscriptionPlan', plan.id, { workspaceType: dto.workspaceType, name: dto.name });
    return plan;
  }

  async updatePlan(adminId: string, planId: string, dto: ManagePlanDto) {
    const existing = await this.prisma.subscriptionPlan.findUnique({ where: { id: planId } });
    if (!existing) throw new NotFoundException('Plan not found');
    if (existing.isDefault && dto.isActive === false) {
      throw new BadRequestException('The default Free plan cannot be disabled');
    }
    if (existing.isDefault && dto.isDefault === false) {
      throw new BadRequestException('The default Free plan cannot be unset');
    }
    // Everyone falls back to the default plan; a price of 0 elsewhere would be
    // a paid plan nobody can pay for.
    if (dto.price !== undefined && existing.isDefault && dto.price !== 0) {
      throw new BadRequestException('The Free plan must stay free');
    }
    if (dto.price === 0 && !existing.isDefault) {
      throw new BadRequestException('A paid plan needs a price above 0');
    }
    if (dto.isDefault) {
      await this.prisma.subscriptionPlan.updateMany({
        where: { workspaceType: existing.workspaceType, isDefault: true, id: { not: planId } },
        data: { isDefault: false },
      });
    }
    const plan = await this.prisma.subscriptionPlan.update({
      where: { id: planId },
      data: {
        name: dto.name,
        slug: dto.slug,
        description: dto.description,
        price: dto.price,
        isActive: dto.isActive,
        isDefault: dto.isDefault,
        displayOrder: dto.displayOrder,
        maxServices: dto.maxServices,
        maxPortfolioImages: dto.maxPortfolioImages,
        maxPortfolioVideos: dto.maxPortfolioVideos,
      },
    });
    await this.syncNumericEntitlements(plan.id, dto);
    await this.auditLog.log(adminId, 'SUBSCRIPTION_PLAN_UPDATED', 'SubscriptionPlan', planId, {
      ...dto,
      previousPrice: Number(existing.price),
    });
    return plan;
  }

  private async syncNumericEntitlements(
    planId: string,
    dto: Pick<ManagePlanDto, 'maxServices' | 'maxPortfolioImages' | 'maxPortfolioVideos'>,
  ) {
    const mappings = [
      { featureKey: 'max_active_services', value: dto.maxServices },
      { featureKey: 'max_portfolio_images', value: dto.maxPortfolioImages },
      { featureKey: 'max_portfolio_videos', value: dto.maxPortfolioVideos },
    ];
    for (const { featureKey, value } of mappings) {
      if (value === undefined) continue;
      await this.prisma.planEntitlement.upsert({
        where: { planId_featureKey: { planId, featureKey } },
        update: { numericValue: value, enabled: value !== null },
        create: { planId, featureKey, numericValue: value, enabled: value !== null },
      });
    }
  }

  private async findDefaultFreePlan(providerType: ProviderType, tx?: Prisma.TransactionClient) {
    const db = tx ?? this.prisma;
    return db.subscriptionPlan.findFirst({
      where: { workspaceType: providerType, isActive: true, OR: [{ isDefault: true }, { slug: 'free' }, { name: 'FREE' }] },
      orderBy: [{ isDefault: 'desc' }, { displayOrder: 'asc' }],
    });
  }

  private async numericEntitlementForPlan(
    tx: Prisma.TransactionClient,
    planId: string,
    featureKey: string,
    fallback?: number | null,
  ) {
    const entitlement = await tx.planEntitlement.findUnique({
      where: { planId_featureKey: { planId, featureKey } },
    });
    return entitlement?.numericValue ?? fallback ?? null;
  }

  private featureFallback(features: Prisma.JsonValue | null, featureKey: string) {
    if (!features || typeof features !== 'object' || Array.isArray(features)) return false;
    const value = (features as Record<string, unknown>)[featureKey];
    return value === true || value === 'advanced' || value === 'boosted' || value === 'priority';
  }
}

/** Plans are stored in capitals ("STANDARD"). */
function titleCase(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
}
