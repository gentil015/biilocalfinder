import { Injectable, OnModuleInit } from '@nestjs/common';
import { ScheduledTasksService } from '../common/services/scheduled-tasks.service';
import { visibleProvider } from '../common/visible-provider';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';

/** Photos are added one by one; followers hear about the job when it looks finished. */
const QUIET_FOR = 30 * 60 * 1000;
const JOBS_AT_A_TIME = 20;
const MOST_FOLLOWERS = 1000;

/** Tells the people who follow a provider about a new job in the portfolio. */
@Injectable()
export class NewWorkProcessor implements OnModuleInit {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    private tasks: ScheduledTasksService,
  ) {}

  onModuleInit() {
    this.tasks.register('new-work', { everyMinutes: 15 }, () => this.run());
  }

  async run(now = new Date()) {
    const quiet = new Date(now.getTime() - QUIET_FOR);
    const jobs = await this.prisma.portfolio.findMany({
      where: {
        followersToldAt: null,
        provider: visibleProvider(),
        images: { some: { mediaType: 'IMAGE' }, none: { createdAt: { gt: quiet } } },
      },
      select: { id: true, title: true, provider: { select: { id: true, userId: true, businessName: true } } },
      orderBy: { createdAt: 'asc' },
      take: JOBS_AT_A_TIME,
    });
    let told = 0;
    for (const { id, title, provider } of jobs) {
      const claimed = await this.prisma.portfolio.updateMany({ where: { id, followersToldAt: null }, data: { followersToldAt: now } });
      if (!claimed.count) continue;
      const followers = await this.prisma.favorite.findMany({
        where: { providerId: provider.id, userId: { not: provider.userId }, user: { status: 'ACTIVE' } },
        select: { userId: true },
        take: MOST_FOLLOWERS,
      });
      // The day is in the key: at most one message a day from the same provider.
      const day = now.toISOString().slice(0, 10);
      await this.notifications.notifyMany(
        followers.map(({ userId }) => {
          const eventKey = `provider:${provider.id}:new-work:${day}:${userId}`;
          return {
            userId,
            type: 'PROVIDER_NEW_WORK' as const,
            title: `${provider.businessName} showed new work`,
            body: `${title}. Have a look at the photos.`,
            data: { providerId: provider.id, providerName: provider.businessName, portfolioId: id, workTitle: title },
            eventKey,
            dedupeKey: eventKey,
          };
        }),
      );
      told += followers.length;
    }
    return told;
  }
}
