import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { EngagementCampaignService } from '../notifications/engagement-campaign.service';
import { SavedSearchesService } from './saved-searches.service';
import { ScheduledTasksService } from '../common/services/scheduled-tasks.service';
import { visibleProvider } from '../common/visible-provider';
import { goalLine } from '../weekly-goal/goal-words';
import { RANKED, WeeklyGoalService, missingForTop } from '../weekly-goal/weekly-goal.service';
import { TipStep, nextStep, providerTip } from '../notifications/provider-tips';
import { setupStep, setupWords } from '../notifications/setup-reminders';
import { runInBackground } from '../common/utils/background';

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
/** At most this many ideas in a week, and never two within a day. */
const IDEAS_PER_WEEK = 3;
const IDEA_GAP = 20 * 60 * MINUTE;
/** Nothing opened this many times in a row: leave the person alone for a while. */
const IGNORED_IN_A_ROW = 4;
const LEAVE_ALONE = 45 * DAY;

/** What a person is waiting for goes out before our ideas. */
const FIRST = ['offers_waiting', 'saved_search_matches', 'book_again', 'provider_demand', 'finish_setup', 'provider_tips', 'first_request'];
const rank = (key: string) => (FIRST.includes(key) ? FIRST.indexOf(key) : FIRST.length);

type ExplicitInterests = { preferredServices: string[]; preferredCategories: string[] };

@Injectable()
export class EngagementSweepProcessor implements OnModuleInit {
  private readonly logger = new Logger(EngagementSweepProcessor.name);

  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    private campaigns: EngagementCampaignService,
    private savedSearches: SavedSearchesService,
    private tasks: ScheduledTasksService,
    private goals: WeeklyGoalService,
  ) {}

  onModuleInit() {
    runInBackground(this.logger, 'Preparing engagement campaigns', () => this.campaigns.ensureDefaults());
    this.tasks.register('engagement-campaigns', { everyMinutes: 5 }, () => this.run());
  }

  async run() {
    const now = new Date();
    const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const campaigns = await this.prisma.engagementCampaign.findMany({ where: { enabled: true } });
    campaigns.sort((a, b) => rank(a.key) - rank(b.key));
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
    if (campaign.key === 'offers_waiting') return this.offersWaiting(campaign, now);
    if (campaign.key === 'book_again') return this.bookAgain(campaign, now);
    if (campaign.key === 'first_request') return this.firstRequest(campaign, now);
    if (campaign.key === 'finish_setup') return this.finishSetup(campaign, now);
    if (campaign.key === 'provider_tips') return this.providerTips(campaign, now);
    if (campaign.key === 'provider_demand') return this.providerDemand(campaign, now);
    return 0;
  }

  /** A price is waiting: the client asked for it, so our limits do not apply. */
  private async offersWaiting(campaign: any, now: Date) {
    const quotes = await this.prisma.quote.findMany({
      where: {
        status: 'PENDING',
        createdAt: { lte: new Date(now.getTime() - DAY), gte: new Date(now.getTime() - 7 * DAY) },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        // Once they started talking about the price, the chat reminds them.
        revisions: { none: {} },
        provider: visibleProvider(),
        request: { status: { in: ['OPEN', 'QUOTED'] }, client: { user: { status: 'ACTIVE' } } },
      },
      select: {
        id: true,
        price: true,
        currency: true,
        requestId: true,
        provider: { select: { businessName: true } },
        request: {
          select: {
            title: true,
            service: { select: { name: true } },
            client: { select: { userId: true, user: { select: { locale: true } } } },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
      take: this.rule(campaign, 'maxRecipients', 500),
    });
    const told = new Set<string>();
    let sent = 0;
    for (const quote of quotes) {
      const { userId, user } = quote.request.client;
      const eventKey = `engagement:${campaign.key}:${quote.requestId}`;
      if (told.has(userId) || (await this.alreadySent(eventKey))) continue;
      told.add(userId);
      const copy = this.campaigns.render(campaign, user.locale, {
        providerName: quote.provider.businessName,
        price: `${Number(quote.price).toLocaleString('en-US')} ${quote.currency}`,
        serviceName: quote.request.service?.name ?? quote.request.title,
      });
      await this.notifications.notify({
        userId,
        type: 'OFFER_WAITING',
        ...copy,
        campaignKey: campaign.key,
        data: { requestId: quote.requestId, quoteId: quote.id },
        eventKey,
      });
      sent++;
    }
    return sent;
  }

  /** Once per job, and only after a job that did not end badly. */
  private async bookAgain(campaign: any, now: Date) {
    const bookings = await this.prisma.booking.findMany({
      where: {
        status: 'COMPLETED',
        completedAt: {
          lte: new Date(now.getTime() - this.rule(campaign, 'minDays', 30) * DAY),
          gte: new Date(now.getTime() - this.rule(campaign, 'maxDays', 120) * DAY),
        },
        provider: visibleProvider(),
        client: { user: { status: 'ACTIVE' } },
        disputes: { none: {} },
        OR: [{ review: { is: null } }, { review: { is: { rating: { gte: 4 } } } }],
      },
      select: {
        id: true,
        completedAt: true,
        clientId: true,
        providerId: true,
        provider: { select: { businessName: true } },
        client: { select: { userId: true, user: { select: { locale: true } } } },
        serviceRequest: { select: { title: true, service: { select: { name: true } } } },
      },
      orderBy: { completedAt: 'desc' },
      take: this.rule(campaign, 'maxRecipients', 250) * 2,
    });
    let sent = 0;
    for (const booking of bookings) {
      const { userId, user } = booking.client;
      const eventKey = `engagement:${campaign.key}:${booking.id}`;
      if ((await this.alreadySent(eventKey)) || !(await this.welcome(userId, 'BOOK_AGAIN', campaign, now))) continue;
      const since = await this.prisma.serviceRequest.count({
        where: { clientId: booking.clientId, createdAt: { gt: booking.completedAt! } },
      });
      if (since > 0) continue;
      const copy = this.campaigns.render(campaign, user.locale, {
        providerName: booking.provider.businessName,
        serviceName: booking.serviceRequest.service?.name ?? booking.serviceRequest.title,
      });
      await this.notifications.notify({
        userId,
        type: 'BOOK_AGAIN',
        ...copy,
        campaignKey: campaign.key,
        data: { providerId: booking.providerId },
        eventKey,
      });
      sent++;
    }
    return sent;
  }

  private async firstRequest(campaign: any, now: Date) {
    const users = await this.prisma.user.findMany({
      where: {
        role: 'CLIENT',
        status: 'ACTIVE',
        createdAt: {
          lte: new Date(now.getTime() - this.rule(campaign, 'minDays', 2) * DAY),
          gte: new Date(now.getTime() - this.rule(campaign, 'maxDays', 14) * DAY),
        },
        OR: [{ clientProfile: { is: null } }, { clientProfile: { is: { serviceRequests: { none: {} } } } }],
      },
      select: { id: true, locale: true },
      take: this.rule(campaign, 'maxRecipients', 250),
    });
    let sent = 0;
    for (const user of users) {
      const eventKey = `engagement:${campaign.key}:${user.id}`;
      if ((await this.alreadySent(eventKey)) || !(await this.welcome(user.id, 'FIRST_REQUEST_TIP', campaign, now))) continue;
      await this.notifications.notify({
        userId: user.id,
        type: 'FIRST_REQUEST_TIP',
        ...this.campaigns.render(campaign, user.locale, {}),
        campaignKey: campaign.key,
        data: { screen: 'FIND' },
        eventKey,
      });
      sent++;
    }
    return sent;
  }

  /** People who started a provider page and stopped: the next step, a few times, then no more. */
  private async finishSetup(campaign: any, now: Date) {
    const providers = await this.prisma.provider.findMany({
      where: {
        onboardingStep: { in: ['TYPE_SELECTION', 'PROFILE_DETAILS', 'SERVICES_SETUP'] },
        createdAt: { lte: new Date(now.getTime() - this.rule(campaign, 'minDays', 1) * DAY) },
        // Someone with another page that is live knows the way.
        user: { status: 'ACTIVE', providers: { none: { onboardingStep: 'COMPLETED' } } },
      },
      select: {
        userId: true,
        onboardingStep: true,
        user: { select: { locale: true } },
        services: { where: { isActive: true }, select: { id: true }, take: 1 },
      },
      orderBy: { createdAt: 'desc' },
      take: this.rule(campaign, 'maxRecipients', 500),
    });
    let sent = 0;
    for (const provider of providers) {
      const step = setupStep(provider.onboardingStep, provider.services.length > 0);
      if (!step) continue;
      const times = await this.prisma.notificationOutbox.count({
        where: { userId: provider.userId, payload: { path: ['campaignKey'], equals: campaign.key } },
      });
      if (times >= this.rule(campaign, 'maxTimes', 4)) continue;
      if (!(await this.welcome(provider.userId, 'PROFILE_INCOMPLETE_REMINDER', campaign, now))) continue;
      const words = setupWords(step, provider.user.locale);
      await this.notifications.notify({
        userId: provider.userId,
        type: 'PROFILE_INCOMPLETE_REMINDER',
        ...this.campaigns.render(campaign, provider.user.locale, { stepTitle: words.title, stepBody: words.body }),
        campaignKey: campaign.key,
        data: { step },
        eventKey: `engagement:${campaign.key}:${provider.userId}:${now.toISOString().slice(0, 10)}`,
      });
      sent++;
    }
    return sent;
  }

  /** One missing thing at a time on the phone, the most useful one first. The email lists all of them. */
  private async providerTips(campaign: any, now: Date) {
    const providers = await this.prisma.provider.findMany({
      where: { ...visibleProvider(), createdAt: { lte: new Date(now.getTime() - this.rule(campaign, 'minDays', 2) * DAY) } },
      select: {
        ...RANKED,
        userId: true,
        user: { select: { locale: true, avatarUrl: true } },
      },
      take: this.rule(campaign, 'maxRecipients', 500),
    });
    let sent = 0;
    for (const provider of providers) {
      const missing = missingForTop(provider);
      if (!missing.length || !(await this.welcome(provider.userId, 'PROVIDER_TIP', campaign, now))) continue;

      const earlier = await this.prisma.notificationOutbox.findMany({
        where: { userId: provider.userId, type: 'PROVIDER_TIP' },
        select: { payload: true },
      });
      const told = earlier.map((row) => (row.payload as any)?.data?.step as TipStep);
      const step = nextStep(missing, told, this.rule(campaign, 'maxPerStep', 2));
      if (!step) continue;
      const tip = providerTip(step, provider.user.locale);
      await this.notifications.notify({
        userId: provider.userId,
        type: 'PROVIDER_TIP',
        ...this.campaigns.render(campaign, provider.user.locale, { tipTitle: tip.title, tipBody: tip.body }),
        campaignKey: campaign.key,
        data: { step, steps: missing },
        eventKey: `engagement:${campaign.key}:${provider.userId}:${now.toISOString().slice(0, 10)}`,
      });
      sent++;
    }
    return sent;
  }

  /** How many different people asked for a provider's service this week. */
  private async providerDemand(campaign: any, now: Date) {
    const asked = await this.prisma.serviceRequest.findMany({
      where: { createdAt: { gte: new Date(now.getTime() - 7 * DAY) }, status: { not: 'CANCELLED' } },
      select: { serviceId: true, client: { select: { userId: true } }, service: { select: { name: true } } },
      take: 5000,
    });
    const people = new Map<string, { name: string; users: Set<string> }>();
    for (const request of asked) {
      const entry = people.get(request.serviceId) ?? { name: request.service.name, users: new Set<string>() };
      entry.users.add(request.client.userId);
      people.set(request.serviceId, entry);
    }
    const minPeople = this.rule(campaign, 'minPeople', 2);
    const wanted = [...people].filter(([, entry]) => entry.users.size >= minPeople);
    if (!wanted.length) return 0;

    const providers = await this.prisma.provider.findMany({
      where: { ...visibleProvider(), services: { some: { isActive: true, serviceId: { in: wanted.map(([id]) => id) } } } },
      select: {
        userId: true,
        user: { select: { locale: true } },
        services: { where: { isActive: true }, select: { serviceId: true } },
      },
      take: this.rule(campaign, 'maxRecipients', 500),
    });
    let sent = 0;
    for (const provider of providers) {
      const best = provider.services
        .flatMap(({ serviceId }) => people.get(serviceId) ?? [])
        .map((entry) => ({ name: entry.name, count: entry.users.size - Number(entry.users.has(provider.userId)) }))
        .sort((a, b) => b.count - a.count)[0];
      if (!best || best.count < minPeople || !(await this.welcome(provider.userId, 'PROVIDER_DEMAND', campaign, now))) continue;
      await this.notifications.notify({
        userId: provider.userId,
        type: 'PROVIDER_DEMAND',
        ...this.campaigns.render(campaign, provider.user.locale, { count: best.count, serviceName: best.name }),
        campaignKey: campaign.key,
        data: { count: best.count, serviceName: best.name },
        eventKey: `engagement:${campaign.key}:${provider.userId}:${now.toISOString().slice(0, 10)}`,
      });
      sent++;
    }
    return sent;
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
      if (!(await this.welcome(user.id, 'SERVICE_DISCOVERY_SUMMARY', campaign, now))) continue;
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
      if (!(await this.welcome(user.id, 'ENGAGEMENT_REENGAGEMENT', campaign, now))) continue;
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
    const totals = new Map<string, { providerId: string; locale: string; profileViews: number; serviceViews: number }>();
    for (const provider of providers) {
      const current = totals.get(provider.userId) ?? { providerId: provider.id, locale: provider.user.locale, profileViews: 0, serviceViews: 0 };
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
    for (const [userId, { providerId, ...count }] of totals) {
      if (count.profileViews + count.serviceViews < this.rule(campaign, 'minProfileViews', 1)) continue;
      if (!(await this.welcome(userId, 'PROVIDER_PERFORMANCE_SUMMARY', campaign, now))) continue;
      const copy = this.campaigns.render(campaign, count.locale, count);
      // The numbers alone do not help; one thing to do this week does.
      const goal = await this.goals.goal(providerId).catch(() => null);
      await this.notifications.notify({
        userId,
        type: 'PROVIDER_PERFORMANCE_SUMMARY',
        title: copy.title,
        body: goal ? `${copy.body} ${goalLine(goal, count.locale)}` : copy.body,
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
      if (sent >= maxRecipients) break;
      if (!(await this.welcome(userId, 'SERVICE_INFORMATION_REMINDER', campaign, now))) continue;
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

  private async hasEnabledChannel(userId: string, type: NotificationType) {
    const preference = await this.notifications.getEffectivePreferenceForType(userId, type);
    return preference.mandatory || preference.inApp || preference.push || preference.email || preference.sms || preference.whatsapp;
  }

  /** Whether one more idea is still welcome: wanted, not too often, and not ignored. */
  private async welcome(userId: string, type: NotificationType, campaign: any, now: Date) {
    if (await this.wasSentRecently(userId, campaign, now)) return false;
    if (!(await this.hasEnabledChannel(userId, type))) return false;
    const recent = await this.prisma.$queryRaw<Array<{ createdAt: Date }>>`
      SELECT "createdAt" FROM "notification_outbox"
      WHERE "userId" = ${userId} AND "createdAt" >= ${new Date(now.getTime() - 7 * DAY)} AND payload ? 'campaignKey'
      ORDER BY "createdAt" DESC LIMIT ${IDEAS_PER_WEEK}`;
    if (recent.length >= IDEAS_PER_WEEK) return false;
    if (recent[0] && now.getTime() - recent[0].createdAt.getTime() < IDEA_GAP) return false;

    const last = await this.prisma.notification.findMany({
      where: { userId, campaignKey: { not: null } },
      orderBy: { createdAt: 'desc' },
      take: IGNORED_IN_A_ROW,
      select: { createdAt: true, readAt: true, openedAt: true, clickedAt: true, returnedAt: true },
    });
    const ignored =
      last.length === IGNORED_IN_A_ROW && last.every((row) => !row.readAt && !row.openedAt && !row.clickedAt && !row.returnedAt);
    return !ignored || now.getTime() - last[0].createdAt.getTime() > LEAVE_ALONE;
  }

  private async alreadySent(eventKey: string) {
    return Boolean(await this.prisma.notificationOutbox.findUnique({ where: { eventKey }, select: { id: true } }));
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
      where: { isActive: true, createdAt: { gte: since }, provider: visibleProvider(), OR },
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