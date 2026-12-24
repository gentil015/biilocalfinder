import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger, OnModuleInit } from '@nestjs/common';
import { Job, Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { EngagementCampaignService } from '../notifications/engagement-campaign.service';
import { SavedSearchesService } from './saved-searches.service';
import { runInBackground } from '../common/utils/background';

export const ENGAGEMENT_QUEUE = 'engagement-campaigns';
const SWEEP_JOB = 'sweep';
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
type ExplicitInterests = { preferredServices: string[]; preferredCategories: string[] };

@Processor(ENGAGEMENT_QUEUE)
export class EngagementSweepProcessor extends WorkerHost implements OnModuleInit {
  private readonly logger = new Logger(EngagementSweepProcessor.name);

  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    private campaigns: EngagementCampaignService,
    private savedSearches: SavedSearchesService,
    @InjectQueue(ENGAGEMENT_QUEUE) private queue: Queue,
  ) {
    super();
  }

  onModuleInit() {
    runInBackground(this.logger, 'Scheduling engagement campaigns', async () => {
      await this.campaigns.ensureDefaults();
      await this.queue.upsertJobScheduler('engagement-campaigns-every-5-min', { every: 5 * MINUTE }, { name: SWEEP_JOB });
    });
  }

  async process(job: Job) {
    if (job.name !== SWEEP_JOB) return { ignored: true };
    const now = new Date();
    const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const campaigns = await this.prisma.engagementCampaign.findMany({ where: { enabled: true } });
    const results: Record<string, number> = {};

    for (const campaign of campaigns) {
      if (now.getUTCHours() < campaign.scheduleHour) continue;
      const claimed = await this.prisma.engagementCampaign.updateMany({
        where: {
          key: campaign.key,
          enabled: true,
          OR: [{ lastRunAt: null }, { lastRunAt: { lt: dayStart } }],
        },
        data: { lastRunAt: now },
      });
      if (claimed.count === 0) continue;

      try {
        results[campaign.key] = await this.runCampaign(campaign, now);
      } catch (error) {
        await this.prisma.engagementCampaign.updateMany({
          where: { key: campaign.key, lastRunAt: now },
          data: { lastRunAt: null },
        });
        this.logger.error(`Campaign ${campaign.key} failed: ${(error as Error).message}`);
      }
    }
    return results;
  }

  private async runCampaign(campaign: any, now: Date) {
    if (campaign.key === 'saved_search_matches') return this.savedSearchMatches(campaign, now);
    if (campaign.key === 'weekly_discovery') return this.weeklyDiscovery(campaign, now);
    if (campaign.key === 'inactive_7d' || campaign.key === 'inactive_14d' || campaign.key === 'inactive_30d') {
      return this.inactivity(campaign, now);
    }
    if (campaign.key === 'provider_weekly_performance') return this.providerPerformance(campaign, now);
    if (campaign.key === 'provider_service_refresh') return this.providerServiceRefresh(campaign, now);
    return 0;
  }

  private async savedSearchMatches(campaign: any, now: Date) {
    const maxRecipients = this.rule(campaign, 'maxRecipients', 500);
    const searches = await this.prisma.savedSearch.findMany({
      where: { isActive: true },
      include: { user: { select: { locale: true, status: true } } },
      orderBy: { createdAt: 'desc' },
      take: maxRecipients,
    });
    let sent = 0;

    for (const search of searches) {
      if (search.user.status !== 'ACTIVE' || await this.wasSentRecently(search.userId, campaign, now)) continue;
      const matches = await this.savedSearches.findNewMatches(search);
      if (matches.length) {
        const providerNames = matches.slice(0, 3).map((match) => match.businessName).join(', ');
        const copy = this.campaigns.render(campaign, search.user.locale, {
          searchName: search.name,
          providerNames: `${providerNames}${matches.length > 3 ? ` and ${matches.length - 3} more` : ''}`,
        });
        await this.notifications.notify({
          userId: search.userId,
          type: 'NEW_PROVIDER_MATCH',
          title: copy.title,
          body: copy.body,
          campaignKey: campaign.key,
          data: { savedSearchId: search.id, providerIds: matches.map((match) => match.id) },
          eventKey: `engagement:${campaign.key}:${search.id}:${now.toISOString().slice(0, 10)}`,
        });
        sent++;
      }
      await this.prisma.savedSearch.update({ where: { id: search.id }, data: { lastNotifiedAt: now } });
    }
    return sent;
  }

  private async weeklyDiscovery(campaign: any, now: Date) {
    const maxRecipients = this.rule(campaign, 'maxRecipients', 500);
    const minScore = this.rule(campaign, 'minInterestScore', 3);
    const preferences = await this.prisma.userPreference.findMany({
      where: { personalizationEnabled: true },
      orderBy: { updatedAt: 'desc' },
      take: maxRecipients * 2,
      select: { userId: true, preferredCategories: true, preferredServices: true },
    });
    const users = await this.prisma.user.findMany({
      where: { id: { in: preferences.map((row) => row.userId) }, role: 'CLIENT', status: 'ACTIVE' },
      select: { id: true, locale: true },
      take: maxRecipients,
    });
    const preferenceByUser = new Map<string, ExplicitInterests>(
      preferences.map((preference) => [preference.userId, preference]),
    );
    const since = new Date(now.getTime() - campaign.frequencyDays * DAY);
    let sent = 0;

    for (const user of users) {
      if (await this.wasSentRecently(user.id, campaign, now)) continue;
      if (!(await this.hasEnabledChannel(user.id, 'SERVICE_DISCOVERY_SUMMARY'))) continue;
      const interests = await this.interestsFor(user.id, minScore, preferenceByUser.get(user.id));
      const offers = await this.relevantOffers(interests, since, 5);
      if (!offers.length) continue;
      const serviceNames = [...new Set(offers.map((offer) => offer.service.name))].join(', ');
      const copy = this.campaigns.render(campaign, user.locale, { count: offers.length, serviceNames });
      await this.notifications.notify({
        userId: user.id,
        type: 'SERVICE_DISCOVERY_SUMMARY',
        title: copy.title,
        body: copy.body,
        campaignKey: campaign.key,
        data: { screen: 'DISCOVERIES', offeringIds: offers.map((offer) => offer.id), providerIds: offers.map((offer) => offer.provider.id) },
        eventKey: `engagement:${campaign.key}:${user.id}:${now.toISOString().slice(0, 10)}`,
      });
      sent++;
    }
    return sent;
  }

  private async inactivity(campaign: any, now: Date) {
    const inactiveDays = Number(campaign.key.split('_')[1].replace('d', ''));
    const cutoff = new Date(now.getTime() - inactiveDays * DAY);
    const maxRecipients = this.rule(campaign, 'maxRecipients', 250);
    const oldActivity = await this.prisma.userInteraction.findMany({
      where: { createdAt: { lte: cutoff, gte: new Date(now.getTime() - 365 * DAY) } },
      orderBy: { createdAt: 'desc' },
      distinct: ['userId'],
      select: { userId: true, createdAt: true },
      take: maxRecipients * 4,
    });
    if (!oldActivity.length) return 0;
    const candidateIds = oldActivity.map((row) => row.userId);
    const [activeRows, users, preferences] = await Promise.all([
      this.prisma.userInteraction.findMany({
        where: { userId: { in: candidateIds }, createdAt: { gt: cutoff } },
        distinct: ['userId'],
        select: { userId: true },
      }),
      this.prisma.user.findMany({
        where: { id: { in: candidateIds }, role: 'CLIENT', status: 'ACTIVE' },
        select: { id: true, locale: true },
      }),
      this.prisma.userPreference.findMany({
        where: { userId: { in: candidateIds }, personalizationEnabled: true },
        select: { userId: true, preferredCategories: true, preferredServices: true },
      }),
    ]);
    const activeIds = new Set(activeRows.map((row) => row.userId));
    const usersById = new Map<string, { id: string; locale: string }>(users.map((user) => [user.id, user]));
    const preferencesByUser = new Map<string, ExplicitInterests>(
      preferences.map((preference) => [preference.userId, preference]),
    );
    const minScore = this.rule(campaign, 'minInterestScore', 3);
    let sent = 0;

    for (const activity of oldActivity) {
      const user = usersById.get(activity.userId);
      if (!user || activeIds.has(user.id)) continue;
      const ageDays = (now.getTime() - activity.createdAt.getTime()) / DAY;
      if ((inactiveDays === 7 && ageDays >= 14) || (inactiveDays === 14 && ageDays >= 30)) continue;
      if (!(await this.hasEnabledChannel(user.id, 'ENGAGEMENT_REENGAGEMENT'))) continue;
      const alreadySent = await this.prisma.notification.findUnique({
        where: { userId_eventKey: { userId: user.id, eventKey: `engagement:${campaign.key}:${user.id}:${activity.createdAt.toISOString()}` } },
        select: { id: true },
      });
      if (alreadySent) continue;
      const interests = await this.interestsFor(user.id, minScore, preferencesByUser.get(user.id));
      const offers = await this.relevantOffers(interests, activity.createdAt, 5);
      if (!offers.length) continue;
      const copy = this.campaigns.render(campaign, user.locale, { count: offers.length });
      await this.notifications.notify({
        userId: user.id,
        type: 'ENGAGEMENT_REENGAGEMENT',
        title: copy.title,
        body: copy.body,
        campaignKey: campaign.key,
        data: { screen: 'DISCOVERIES', offeringIds: offers.map((offer) => offer.id), providerIds: offers.map((offer) => offer.provider.id) },
        eventKey: `engagement:${campaign.key}:${user.id}:${activity.createdAt.toISOString()}`,
      });
      sent++;
      if (sent >= maxRecipients) break;
    }
    return sent;
  }

  private async providerPerformance(campaign: any, now: Date) {
    const maxRecipients = this.rule(campaign, 'maxRecipients', 500);
    const providers = await this.prisma.provider.findMany({
      where: { onboardingStep: 'COMPLETED', user: { status: 'ACTIVE' } },
      select: { id: true, userId: true, user: { select: { locale: true } } },
      take: maxRecipients,
    });
    if (!providers.length) return 0;
    const since = new Date(now.getTime() - campaign.frequencyDays * DAY);
    const providerIds = providers.map((provider) => provider.id);
    const profileViews = await this.prisma.userInteraction.groupBy({
      by: ['entityId'],
      where: { type: 'VIEW_PROVIDER', entityType: 'PROVIDER', entityId: { in: providerIds }, createdAt: { gte: since } },
      _count: { _all: true },
    });
    const offerings = await this.prisma.serviceOffering.findMany({
      where: { providerId: { in: providerIds } },
      select: { id: true, providerId: true },
    });
    const offeringToProvider = new Map(offerings.map((offer) => [offer.id, offer.providerId]));
    const serviceViews = offerings.length
      ? await this.prisma.userInteraction.groupBy({
          by: ['entityId'],
          where: { type: 'VIEW_SERVICE', entityType: 'SERVICE_OFFERING', entityId: { in: offerings.map((offer) => offer.id) }, createdAt: { gte: since } },
          _count: { _all: true },
        })
      : [];
    const totals = new Map<string, { locale: string; profileViews: number; serviceViews: number }>();
    for (const provider of providers) {
      const current = totals.get(provider.userId) ?? { locale: provider.user.locale, profileViews: 0, serviceViews: 0 };
      totals.set(provider.userId, current);
    }
    for (const row of profileViews) {
      const provider = providers.find((item) => item.id === row.entityId);
      if (provider) totals.get(provider.userId)!.profileViews += row._count._all;
    }
    for (const row of serviceViews) {
      const providerId = row.entityId ? offeringToProvider.get(row.entityId) : undefined;
      const provider = providers.find((item) => item.id === providerId);
      if (provider) totals.get(provider.userId)!.serviceViews += row._count._all;
    }

    let sent = 0;
    for (const [userId, count] of totals) {
      if (count.profileViews + count.serviceViews < this.rule(campaign, 'minProfileViews', 1)) continue;
      if (await this.wasSentRecently(userId, campaign, now)) continue;
      const copy = this.campaigns.render(campaign, count.locale, count);
      await this.notifications.notify({
        userId,
        type: 'PROVIDER_PERFORMANCE_SUMMARY',
        title: copy.title,
        body: copy.body,
        campaignKey: campaign.key,
        data: { ...count, screen: 'PROVIDER_ANALYTICS' },
        eventKey: `engagement:${campaign.key}:${userId}:${now.toISOString().slice(0, 10)}`,
      });
      sent++;
    }
    return sent;
  }

  private async providerServiceRefresh(campaign: any, now: Date) {
    const staleDays = this.rule(campaign, 'staleDays', 180);
    const maxRecipients = this.rule(campaign, 'maxRecipients', 500);
    const stale = await this.prisma.serviceOffering.findMany({
      where: {
        isActive: true,
        updatedAt: { lte: new Date(now.getTime() - staleDays * DAY) },
        provider: { onboardingStep: 'COMPLETED', user: { status: 'ACTIVE' } },
      },
      select: {
        id: true,
        providerId: true,
        provider: { select: { userId: true, user: { select: { locale: true } } } },
      },
      orderBy: { updatedAt: 'asc' },
      take: maxRecipients * 5,
    });
    const byUser = new Map<string, { locale: string; offeringIds: string[] }>();
    for (const offering of stale) {
      const current: { locale: string; offeringIds: string[] } =
        byUser.get(offering.provider.userId) ?? { locale: offering.provider.user.locale, offeringIds: [] };
      current.offeringIds.push(offering.id);
      byUser.set(offering.provider.userId, current);
    }
    let sent = 0;
    for (const [userId, details] of byUser) {
      if (sent >= maxRecipients || await this.wasSentRecently(userId, campaign, now)) continue;
      if (!(await this.hasEnabledChannel(userId, 'SERVICE_INFORMATION_REMINDER'))) continue;
      const copy = this.campaigns.render(campaign, details.locale, { count: details.offeringIds.length });
      await this.notifications.notify({
        userId,
        type: 'SERVICE_INFORMATION_REMINDER',
        title: copy.title,
        body: copy.body,
        campaignKey: campaign.key,
        data: { screen: 'PROVIDER_SERVICES', offeringIds: details.offeringIds },
        eventKey: `engagement:${campaign.key}:${userId}:${now.toISOString().slice(0, 10)}`,
      });
      sent++;
    }
    return sent;
  }

  private async interestsFor(userId: string, minScore: number, preference?: ExplicitInterests) {
    const observed = await this.prisma.userInterest.findMany({
      where: { userId, score: { gte: minScore } },
      orderBy: { score: 'desc' },
      take: 5,
      select: { serviceId: true, categoryId: true },
    });
    const byPair = new Map<string, { serviceId: string | null; categoryId: string | null }>();
    for (const interest of observed) byPair.set(`${interest.categoryId ?? ''}:${interest.serviceId ?? ''}`, interest);
    for (const serviceId of preference?.preferredServices ?? []) byPair.set(`:${serviceId}`, { serviceId, categoryId: null });
    for (const categoryId of preference?.preferredCategories ?? []) byPair.set(`${categoryId}:`, { serviceId: null, categoryId });
    return [...byPair.values()];
  }

  private async hasEnabledChannel(userId: string, type: 'SERVICE_DISCOVERY_SUMMARY' | 'ENGAGEMENT_REENGAGEMENT' | 'PROVIDER_PERFORMANCE_SUMMARY' | 'SERVICE_INFORMATION_REMINDER') {
    const preference = await this.notifications.getEffectivePreferenceForType(userId, type);
    return preference.mandatory || preference.inApp || preference.push || preference.email || preference.sms || preference.whatsapp;
  }

  private async relevantOffers(interests: Array<{ serviceId: string | null; categoryId: string | null }>, since: Date, take: number) {
    const serviceIds = [...new Set(interests.map((row) => row.serviceId).filter((value): value is string => !!value))];
    const categoryIds = [...new Set(interests.map((row) => row.categoryId).filter((value): value is string => !!value))];
    const OR = [
      ...(serviceIds.length ? [{ serviceId: { in: serviceIds } }] : []),
      ...(categoryIds.length ? [{ service: { categoryId: { in: categoryIds } } }] : []),
    ];
    if (!OR.length) return [];
    return this.prisma.serviceOffering.findMany({
      where: { isActive: true, createdAt: { gte: since }, provider: { onboardingStep: 'COMPLETED', user: { status: 'ACTIVE' } }, OR },
      include: { service: { select: { name: true } }, provider: { select: { id: true } } },
      orderBy: { createdAt: 'desc' },
      take,
    });
  }

  private async wasSentRecently(userId: string, campaign: any, now: Date) {
    const recent = await this.prisma.notificationOutbox.findFirst({
      where: {
        userId,
        createdAt: { gte: new Date(now.getTime() - campaign.frequencyDays * DAY) },
        payload: { path: ['campaignKey'], equals: campaign.key },
      },
      select: { id: true },
    });
    return Boolean(recent);
  }

  private rule(campaign: any, key: string, fallback: number) {
    const value = Number(campaign.targetingRules?.[key]);
    return Number.isFinite(value) && value > 0 ? Math.min(value, 5000) : fallback;
  }
}