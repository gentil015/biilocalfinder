import { toJobId } from '../common/utils/job-id';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { randomUUID } from 'crypto';
import { NotificationCategory, NotificationType, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CATEGORY_LABELS,
  DEFAULT_PREFERENCE,
  NOTIFICATION_TYPE_CATEGORY,
  NotificationChannel,
  NotificationPriority,
  isMandatoryNotification,
  priorityForType,
} from './notification-categories';
import { UpdatePreferenceDto } from './dto/update-preference.dto';
import { RegisterPushSubscriptionDto } from './dto/register-push-subscription.dto';
import { RegisterExpoPushSubscriptionDto } from './dto/register-expo-push-subscription.dto';
import { UpdateNotificationSettingsDto } from './dto/update-notification-settings.dto';
import { AdminBroadcastDto } from './dto/admin-broadcast.dto';
import { isSmsConfigured } from './channels/sms-sender';
import { isWhatsAppConfigured } from './channels/whatsapp-sender';
import { isSitePath, notificationLink } from './notification-links';
import { notificationActions } from './notification-actions';
import { withinRedisTime } from '../common/utils/within-redis-time';
import { ScheduledTasksService } from '../common/services/scheduled-tasks.service';

export const NOTIFICATIONS_QUEUE = 'notifications';
export const NOTIFICATION_OUTBOX_RECOVERY_JOB = 'recover-outbox';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** A message not picked up this long after it was due is sent again. */
const PICKUP_TIME = 5 * MINUTE;
/** A message being sent for longer than this was interrupted. */
const SEND_TIME = 15 * MINUTE;
/** A normal job tries 3 times, so this allows the job and one more round. */
const MAX_ATTEMPTS = 5;
/** Older than this, a message is only added to the list in the app: no push, email or SMS. */
const ALERT_WITHIN = 24 * HOUR;
/** Older than this, it is no longer useful and is not sent. */
const KEEP_WITHIN = 30 * 24 * HOUR;

/** The outbox prevents duplicates, so finished jobs need not stay in Redis. */
const DISPATCH_OPTIONS = {
  attempts: 3,
  backoff: { type: 'exponential' as const, delay: 2000 },
  removeOnComplete: true,
  removeOnFail: true,
};

export interface NotificationJobData {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string;
  data?: Record<string, unknown>;
  campaignKey?: string;
  dedupeKey?: string;
  eventKey?: string;
  priority?: NotificationPriority;
  channels?: NotificationChannel[];
  category?: NotificationCategory;
  locale?: string;
  delayMs?: number;
  /** Set when a message goes out late: when it was written (ISO date). */
  writtenAt?: string;
}

export interface NotificationListFilter {
  category?: NotificationCategory;
  unreadOnly?: boolean;
  archived?: boolean;
  remindersOnly?: boolean;
}

const REMINDER_NOTIFICATION_TYPES: NotificationType[] = [
  'BOOKING_REMINDER',
  'BOOKING_PENDING_RESPONSE_REMINDER',
  'REVIEW_REQUEST',
  'SUBSCRIPTION_EXPIRING',
  'SUBSCRIPTION_EXPIRED',
  'MESSAGE_UNREAD_REMINDER',
  'CHAT_NO_QUOTE_REMINDER',
  'SERVICE_REQUEST_PENDING_REMINDER',
  'PROFILE_INCOMPLETE_REMINDER',
  'PHONE_VERIFICATION_REMINDER',
  'VERIFICATION_PENDING_REMINDER',
];

function defaultEmailForRole(role: UserRole | null | undefined): boolean {
  return role === UserRole.PROVIDER;
}

function defaultTypeForCategory(category: NotificationCategory): NotificationType {
  const type = (Object.keys(NOTIFICATION_TYPE_CATEGORY) as NotificationType[]).find(
    (value) => NOTIFICATION_TYPE_CATEGORY[value] === category,
  );
  return type ?? NotificationType.SYSTEM_ANNOUNCEMENT;
}

@Injectable()
export class NotificationsService implements OnModuleInit {
  private readonly logger = new Logger(NotificationsService.name);
  /** Set by NotificationsProcessor, which knows the channels. */
  deliver?: (data: NotificationJobData) => Promise<unknown>;
  /** Set by JobAlertsService: sends a new job to the provider's phone, to be answered there. */
  sendJobToPhone?: (userId: string, data: Record<string, unknown> | undefined) => Promise<{ status: string; provider?: string; providerMessageId?: string; error?: string }>;

  constructor(
    private prisma: PrismaService,
    @InjectQueue(NOTIFICATIONS_QUEUE) private queue: Queue<NotificationJobData>,
    private tasks: ScheduledTasksService,
  ) {}

  onModuleInit() {
    this.tasks.register('notification-outbox', { everyMinutes: 5 }, () => this.recoverPendingOutbox());
  }

  async removeOldSchedules() {
    await this.queue.removeJobScheduler('recover-outbox-every-5-min');
    await this.queue.removeRepeatable(NOTIFICATION_OUTBOX_RECOVERY_JOB, { every: MINUTE }, NOTIFICATION_OUTBOX_RECOVERY_JOB);
  }

  async notify(input: NotificationJobData) {
    const eventKey = input.eventKey ?? input.dedupeKey ?? randomUUID();
    const data: NotificationJobData = {
      ...input,
      eventKey,
      dedupeKey: input.dedupeKey ?? eventKey,
      priority: input.priority ?? priorityForType(input.type),
      category: input.category ?? NOTIFICATION_TYPE_CATEGORY[input.type],
    };

    try {
      await this.prisma.notificationOutbox.create({
        data: {
          eventKey,
          userId: data.userId,
          type: data.type,
          payload: data as any,
          availableAt: new Date(Date.now() + (data.delayMs ?? 0) + PICKUP_TIME),
        },
      });
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') return;
      this.logger.warn(`Could not write notification outbox (${data.type}): ${(err as Error).message}`);
      return;
    }

    await this.enqueue(data);
  }

  async notifyMany(items: NotificationJobData[]) {
    if (items.length === 0) return;
    const prepared = items.map((input) => {
      const eventKey = input.eventKey ?? input.dedupeKey ?? randomUUID();
      return {
        ...input,
        eventKey,
        dedupeKey: input.dedupeKey ?? eventKey,
        priority: input.priority ?? priorityForType(input.type),
        category: input.category ?? NOTIFICATION_TYPE_CATEGORY[input.type],
      } satisfies NotificationJobData;
    });

    try {
      await this.prisma.notificationOutbox.createMany({
        data: prepared.map((data) => ({
          eventKey: data.eventKey!,
          userId: data.userId,
          type: data.type,
          payload: data as any,
          availableAt: new Date(Date.now() + (data.delayMs ?? 0) + PICKUP_TIME),
        })),
        skipDuplicates: true,
      });
    } catch (err) {
      this.logger.warn(`Could not write ${prepared.length} outbox rows: ${(err as Error).message}`);
      return;
    }

    try {
      await withinRedisTime(() => this.queue.addBulk(
        prepared.map((data) => ({
          name: 'dispatch',
          data,
          opts: {
            jobId: data.dedupeKey ? toJobId(data.dedupeKey) : undefined,
            ...DISPATCH_OPTIONS,
            ...(data.delayMs && data.delayMs > 0 ? { delay: data.delayMs } : {}),
          },
        })),
      ));
    } catch (err) {
      await this.sendWithoutQueue(prepared);
      this.logger.warn(`Could not enqueue ${prepared.length} notifications: ${(err as Error).message}`);
    }
  }

  private async enqueue(data: NotificationJobData) {
    try {
      await withinRedisTime(() => this.queue.add('dispatch', data, {
        ...DISPATCH_OPTIONS,
        ...(data.dedupeKey ? { jobId: toJobId(data.dedupeKey) } : {}),
        ...(data.delayMs && data.delayMs > 0 ? { delay: data.delayMs } : {}),
      }));
    } catch (err) {
      await this.sendWithoutQueue([data]);
      this.logger.warn(`Could not enqueue notification (${data.type}): ${(err as Error).message}`);
    }
  }

  /** Lets the next recovery run send these messages, without the pickup time. */
  private async sendWithoutQueue(items: NotificationJobData[]) {
    await this.prisma.notificationOutbox
      .updateMany({
        where: { eventKey: { in: items.filter((item) => !item.delayMs).map((item) => item.eventKey!) }, status: 'PENDING' },
        data: { availableAt: new Date() },
      })
      .catch(() => undefined);
  }

  /** False when this message was already sent or dropped, so nothing must be sent. */
  async claimOutboxEvent(eventKey: string | undefined): Promise<boolean> {
    if (!eventKey) return true;
    const claimed = await this.prisma.notificationOutbox.updateMany({
      where: { eventKey, status: { notIn: ['DONE', 'CANCELLED'] } },
      data: {
        status: 'PROCESSING',
        attempts: { increment: 1 },
        availableAt: new Date(Date.now() + SEND_TIME),
      },
    });
    return claimed.count > 0;
  }

  async completeOutboxEvent(eventKey: string | undefined, status: 'DONE' | 'FAILED', error?: string) {
    if (!eventKey) return;
    await this.prisma.notificationOutbox.updateMany({
      where: { eventKey, status: { not: 'DONE' } },
      data: {
        status,
        lastError: error ? error.slice(0, 1000) : null,
        processedAt: new Date(),
      },
    });
  }

  /** Keeps a message for later; the recovery run sends the rest of it then. */
  async postpone(eventKey: string | undefined, until: Date): Promise<boolean> {
    if (!eventKey) return false;
    const kept = await this.prisma.notificationOutbox.updateMany({
      where: { eventKey, status: 'PROCESSING' },
      // Waiting is not a failed try.
      data: { status: 'PENDING', availableAt: until, attempts: { decrement: 1 } },
    });
    return kept.count > 0;
  }

  async trackDelivery(
    eventKey: string | undefined,
    userId: string,
    channel: string,
    result: { status: string; provider?: string; providerMessageId?: string; error?: string },
  ) {
    if (!eventKey) return;
    const data = {
      status: result.status,
      provider: result.provider,
      providerMessageId: result.providerMessageId,
      error: result.error?.slice(0, 1000),
      sentAt: result.status === 'ACCEPTED' || result.status === 'DELIVERED' ? new Date() : null,
      attempts: 1,
    };
    await this.prisma.notificationDelivery.upsert({
      where: { eventKey_channel: { eventKey, channel } },
      create: { eventKey, userId, channel, ...data },
      update: {
        ...data,
        attempts: { increment: 1 } as any,
      },
    });
  }

  /**
   * Sends messages that never reached the queue or were interrupted, for
   * example while Redis is unavailable.
   */
  async recoverPendingOutbox() {
    const now = Date.now();
    const waiting = { status: { in: ['PENDING', 'PROCESSING'] }, availableAt: { lte: new Date(now) } };
    await this.prisma.notificationOutbox.updateMany({
      where: { ...waiting, createdAt: { lt: new Date(now - KEEP_WITHIN) } },
      data: { status: 'CANCELLED', lastError: 'Too old to send', processedAt: new Date(now) },
    });
    await this.prisma.notificationOutbox.updateMany({
      where: { ...waiting, attempts: { gte: MAX_ATTEMPTS } },
      data: { status: 'FAILED', processedAt: new Date(now) },
    });

    // Reserves the rows, so two servers never pick the same ones.
    const rows = await this.prisma.$queryRaw<
      Array<{
        eventKey: string;
        userId: string;
        type: NotificationType;
        payload: NotificationJobData;
        attempts: number;
        createdAt: Date;
      }>
    >`
      UPDATE "notification_outbox"
      SET status = 'PROCESSING',
          "availableAt" = (NOW() AT TIME ZONE 'UTC') + INTERVAL '15 minutes'
      WHERE id IN (
        SELECT id FROM "notification_outbox"
        WHERE status IN ('PENDING', 'PROCESSING')
          AND "availableAt" <= (NOW() AT TIME ZONE 'UTC')
          AND attempts < ${MAX_ATTEMPTS}
        ORDER BY "availableAt" ASC
        LIMIT 25
        FOR UPDATE SKIP LOCKED
      )
      RETURNING "eventKey", "userId", "type", payload, attempts, "createdAt"
    `;
    if (rows.length === 0) return 0;

    // Sent from here, not through the queue, so it also works without Redis.
    // A message that fails is due again after the reserved time.
    for (const row of rows) {
      await this.deliver?.(this.lateMessage(row, now)).catch((error: Error) =>
        this.logger.warn(`Late message ${row.eventKey} was not sent: ${error.message}`),
      );
    }
    return rows.length;
  }

  private lateMessage(
    row: { eventKey: string; userId: string; type: NotificationType; payload: NotificationJobData; createdAt: Date },
    now: number,
  ): NotificationJobData {
    const data: NotificationJobData = {
      ...row.payload,
      eventKey: row.eventKey,
      userId: row.userId,
      type: row.type,
      writtenAt: row.createdAt.toISOString(),
    };
    // Permits, checks and account limits still need an answer days later.
    const stillUrgent = NOTIFICATION_TYPE_CATEGORY[row.type] === 'TRUST';
    if (stillUrgent || now - row.createdAt.getTime() <= ALERT_WITHIN) return data;
    return { ...data, channels: (data.channels ?? ['inApp']).filter((channel) => channel === 'inApp') };
  }

  async findMine(userId: string, page = 1, limit = 20, filters: NotificationListFilter = {}) {
    const safeLimit = Math.min(Math.max(limit, 1), 100);
    const categoryTypes = filters.category
      ? (Object.keys(NOTIFICATION_TYPE_CATEGORY) as NotificationType[]).filter(
          (type) => NOTIFICATION_TYPE_CATEGORY[type] === filters.category,
        )
      : undefined;
    const types = filters.remindersOnly
      ? categoryTypes
        ? categoryTypes.filter((type) => REMINDER_NOTIFICATION_TYPES.includes(type))
        : REMINDER_NOTIFICATION_TYPES
      : categoryTypes;
    const where = {
      userId,
      archivedAt: filters.archived ? { not: null } : null,
      ...(filters.unreadOnly ? { readAt: null } : {}),
      ...(types ? { type: { in: types } } : {}),
    };

    const [items, total, unreadCount, recipient] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (Math.max(page, 1) - 1) * safeLimit,
        take: safeLimit,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: { userId, archivedAt: null, readAt: null } }),
      this.prisma.user.findUnique({ where: { id: userId }, select: { role: true, locale: true } }),
    ]);
    const resolvedItems = items.map((item) => {
      const data = item.data && typeof item.data === 'object' && !Array.isArray(item.data)
        ? item.data as Record<string, unknown>
        : undefined;
      const action = notificationLink(item.type, data, recipient?.role);
      const actions = notificationActions(item.type, data, recipient?.role, recipient?.locale);
      return { ...item, data, actionUrl: action.href, actionLabel: actions[0]?.label ?? action.label, actions };
    });
    return { items: resolvedItems, total, unreadCount, page: Math.max(page, 1), limit: safeLimit };
  }

  async markRead(id: string, userId: string) {
    const notification = await this.prisma.notification.findUnique({ where: { id } });
    if (!notification || notification.userId !== userId) throw new NotFoundException('Notification not found');
    const now = new Date();
    return this.prisma.notification.update({
      where: { id },
      data: { readAt: notification.readAt ?? now, openedAt: notification.openedAt ?? now },
    });
  }

  async trackClick(id: string, userId: string) {
    const updated = await this.prisma.notification.updateMany({
      where: { id, userId, archivedAt: null },
      data: { clickedAt: new Date(), openedAt: new Date() },
    });
    if (updated.count === 0) throw new NotFoundException('Notification not found');
    return this.prisma.notification.findUnique({ where: { id } });
  }

  async markAllRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, archivedAt: null, readAt: null },
      data: { readAt: new Date() },
    });
    return { success: true };
  }

  async archive(id: string, userId: string) {
    const notification = await this.prisma.notification.findUnique({ where: { id } });
    if (!notification || notification.userId !== userId) throw new NotFoundException('Notification not found');
    return this.prisma.notification.update({ where: { id }, data: { archivedAt: new Date() } });
  }

  async remove(id: string, userId: string) {
    const notification = await this.prisma.notification.findUnique({ where: { id } });
    if (!notification || notification.userId !== userId) throw new NotFoundException('Notification not found');
    await this.prisma.notification.delete({ where: { id } });
    return { success: true };
  }

  async getPreferences(userId: string) {
    const [rows, user] = await Promise.all([
      this.prisma.notificationPreference.findMany({ where: { userId } }),
      this.prisma.user.findUnique({ where: { id: userId }, select: { role: true } }),
    ]);
    const byCategory = new Map(rows.map((r: any) => [r.category, r]));
    const defaultEmail = defaultEmailForRole(user?.role);
    const smsAvailable = isSmsConfigured();
    const whatsappAvailable = isWhatsAppConfigured();

    return (Object.keys(CATEGORY_LABELS) as NotificationCategory[]).map((category) => {
      const row = byCategory.get(category) as any;
      return {
        category,
        ...CATEGORY_LABELS[category],
        inApp: row?.inApp ?? DEFAULT_PREFERENCE.inApp,
        push: row?.push ?? DEFAULT_PREFERENCE.push,
        email: row?.email ?? defaultEmail,
        sms: row?.sms ?? DEFAULT_PREFERENCE.sms,
        whatsapp: row?.whatsapp ?? DEFAULT_PREFERENCE.whatsapp,
        smsAvailable,
        whatsappAvailable,
      };
    });
  }

  async updatePreference(userId: string, dto: UpdatePreferenceDto) {
    const fields = (['inApp', 'push', 'email', 'sms', 'whatsapp'] as const).reduce<Record<string, boolean>>(
      (acc, key) => {
        if (dto[key] !== undefined) acc[key] = dto[key] as boolean;
        return acc;
      },
      {},
    );
    await this.prisma.notificationPreference.upsert({
      where: { userId_category: { userId, category: dto.category } },
      create: { userId, category: dto.category, ...DEFAULT_PREFERENCE, ...fields },
      update: fields,
    });
    return this.getPreferences(userId);
  }

  async getNotificationSettings(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        locale: true,
        quietHoursEnabled: true,
        quietHoursStart: true,
        quietHoursEnd: true,
        notificationTimezone: true,
        jobPhoneAlerts: true,
        role: true,
      },
    });
    if (!user) throw new NotFoundException('User not found');
    const { role, ...settings } = user;
    return { ...settings, jobPhoneAvailable: role === UserRole.PROVIDER && (isWhatsAppConfigured() || isSmsConfigured()) };
  }

  async updateNotificationSettings(userId: string, dto: UpdateNotificationSettingsDto) {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.quietHoursEnabled !== undefined ? { quietHoursEnabled: dto.quietHoursEnabled } : {}),
        ...(dto.quietHoursStart !== undefined ? { quietHoursStart: dto.quietHoursStart } : {}),
        ...(dto.quietHoursEnd !== undefined ? { quietHoursEnd: dto.quietHoursEnd } : {}),
        ...(dto.jobPhoneAlerts !== undefined ? { jobPhoneAlerts: dto.jobPhoneAlerts } : {}),
        ...(dto.notificationTimezone !== undefined ? { notificationTimezone: dto.notificationTimezone } : {}),
      },
    });
    return this.getNotificationSettings(userId);
  }

  async getEffectivePreferenceForType(userId: string, type: NotificationType) {
    const category = NOTIFICATION_TYPE_CATEGORY[type];
    const [row, user] = await Promise.all([
      this.prisma.notificationPreference.findUnique({
        where: { userId_category: { userId, category } },
      }) as any,
      this.prisma.user.findUnique({ where: { id: userId }, select: { role: true } }),
    ]);
    return {
      category,
      inApp: row?.inApp ?? DEFAULT_PREFERENCE.inApp,
      push: row?.push ?? DEFAULT_PREFERENCE.push,
      email: row?.email ?? defaultEmailForRole(user?.role),
      sms: row?.sms ?? DEFAULT_PREFERENCE.sms,
      whatsapp: row?.whatsapp ?? DEFAULT_PREFERENCE.whatsapp,
      mandatory: isMandatoryNotification(type),
      /** True when these are the person's own choices, not our defaults. */
      chosen: Boolean(row),
    };
  }

  async registerPushSubscription(userId: string, dto: RegisterPushSubscriptionDto) {
    return this.prisma.pushSubscription.upsert({
      where: { endpoint: dto.endpoint },
      create: { userId, endpoint: dto.endpoint, p256dh: dto.p256dh, auth: dto.auth, userAgent: dto.userAgent },
      update: { userId, p256dh: dto.p256dh, auth: dto.auth, userAgent: dto.userAgent },
    });
  }

  async removePushSubscription(userId: string, endpoint: string) {
    await this.prisma.pushSubscription.deleteMany({ where: { userId, endpoint } });
    return { success: true };
  }

  async registerExpoPushSubscription(userId: string, dto: RegisterExpoPushSubscriptionDto) {
    // A phone gets the messages of whoever is signed in on it now, not of the
    // person before them; the browser registration works the same way.
    return this.prisma.expoPushSubscription.upsert({
      where: { token: dto.token },
      create: { userId, token: dto.token, deviceName: dto.deviceName },
      update: { userId, deviceName: dto.deviceName },
    });
  }

  async removeExpoPushSubscription(userId: string, token: string) {
    await this.prisma.expoPushSubscription.deleteMany({ where: { userId, token } });
    return { success: true };
  }

  async broadcast(dto: AdminBroadcastDto) {
    if (!dto.userIds?.length && !dto.role && !dto.category) {
      throw new BadRequestException('Broadcasts must target user IDs, a role, or a category');
    }
    if (dto.link && !isSitePath(dto.link)) throw new BadRequestException('The link must be a page of this website, like /search');
    const type = dto.type ?? (dto.category ? defaultTypeForCategory(dto.category) : NotificationType.SYSTEM_ANNOUNCEMENT);
    const users = await this.prisma.user.findMany({
      where: {
        status: 'ACTIVE',
        ...(dto.userIds?.length ? { id: { in: dto.userIds } } : {}),
        ...(dto.role ? { role: dto.role } : {}),
      },
      select: { id: true },
      take: dto.limit ?? 1000,
    });
    if (users.length === 0) return { recipients: 0, broadcastId: randomUUID() };

    const broadcastId = randomUUID();
    const delayMs = dto.sendAt ? Math.max(0, new Date(dto.sendAt).getTime() - Date.now()) : 0;
    await this.notifyMany(
      users.map((user) => ({
        userId: user.id,
        type,
        title: dto.title,
        body: dto.body,
        data: {
          ...(dto.data ?? {}),
          ...(dto.imageUrl ? { imageUrl: dto.imageUrl } : {}),
          ...(dto.link ? { link: dto.link } : {}),
          broadcastId,
        },
        eventKey: `${broadcastId}:${user.id}`,
        dedupeKey: `${dto.dedupePrefix ?? broadcastId}:${user.id}`,
        priority: dto.priority ?? priorityForType(type),
        channels: dto.channels,
        category: dto.category ?? NOTIFICATION_TYPE_CATEGORY[type],
        delayMs,
      })),
    );
    return { recipients: users.length, broadcastId };
  }

  async getDeliveryAnalytics(userId?: string) {
    const [byStatus, byChannel, browsers, phones, recent] = await Promise.all([
      this.prisma.notificationDelivery.groupBy({
        by: ['status'],
        where: { userId },
        _count: { _all: true },
      }),
      this.prisma.notificationDelivery.groupBy({
        by: ['channel'],
        where: { userId },
        _count: { _all: true },
      }),
      this.prisma.pushSubscription.count(),
      this.prisma.expoPushSubscription.count(),
      this.prisma.notificationDelivery.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    ]);
    return {
      byStatus: Object.fromEntries(byStatus.map((row) => [row.status, row._count._all])),
      byChannel: Object.fromEntries(byChannel.map((row) => [row.channel, row._count._all])),
      reach: {
        browsers,
        phones,
        webPushReady: Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY),
      },
      recent,
    };
  }

  async getEngagementAnalytics(days = 30) {
    const since = new Date(Date.now() - Math.min(Math.max(days, 1), 365) * 24 * 60 * 60 * 1000);
    const [notifications, optedOut, deliveries] = await Promise.all([
      this.prisma.notification.findMany({
        where: { campaignKey: { not: null }, createdAt: { gte: since } },
        select: { campaignKey: true, openedAt: true, clickedAt: true, returnedAt: true, attributedBookings: true },
      }),
      this.prisma.notificationPreference.count({
        where: {
          category: 'DISCOVERY',
          inApp: false,
          push: false,
          email: false,
          sms: false,
          whatsapp: false,
        },
      }),
      this.prisma.$queryRaw<Array<{ campaignKey: string; delivered: bigint }>>`
        SELECT o.payload->>'campaignKey' AS "campaignKey", COUNT(DISTINCT d."eventKey") AS delivered
        FROM "notification_deliveries" d
        JOIN "notification_outbox" o ON o."eventKey" = d."eventKey"
        WHERE d."createdAt" >= ${since}
          AND d.status IN ('ACCEPTED', 'DELIVERED', 'SENT')
          AND o.payload ? 'campaignKey'
        GROUP BY o.payload->>'campaignKey'
      `,
    ]);

    const byCampaign = new Map<string, { sent: number; opened: number; clicked: number; returned: number; bookings: number; delivered: number }>();
    const campaignStats = (key: string) => {
      let stats = byCampaign.get(key);
      if (!stats) {
        stats = { sent: 0, opened: 0, clicked: 0, returned: 0, bookings: 0, delivered: 0 };
        byCampaign.set(key, stats);
      }
      return stats;
    };
    for (const notification of notifications) {
      if (!notification.campaignKey) continue;
      const stats = campaignStats(notification.campaignKey);
      stats.sent++;
      if (notification.openedAt) stats.opened++;
      if (notification.clickedAt) stats.clicked++;
      if (notification.returnedAt) stats.returned++;
      stats.bookings += notification.attributedBookings;
    }
    for (const row of deliveries) {
      if (row.campaignKey) campaignStats(row.campaignKey).delivered = Number(row.delivered);
    }

    return {
      since: since.toISOString(),
      optOuts: { discoveryCategory: optedOut },
      campaigns: Object.fromEntries(
        [...byCampaign.entries()].map(([key, stats]) => [
          key,
          { ...stats, clickThroughRate: stats.sent ? stats.clicked / stats.sent : 0 },
        ]),
      ),
    };
  }

  async getReminderMonitoring() {
    const now = new Date();
    const since24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const reminderTypes: NotificationType[] = [
      'BOOKING_REMINDER',
      'BOOKING_PENDING_RESPONSE_REMINDER',
      'REVIEW_REQUEST',
      'SUBSCRIPTION_EXPIRING',
      'SUBSCRIPTION_EXPIRED',
      'MESSAGE_UNREAD_REMINDER',
      'CHAT_NO_QUOTE_REMINDER',
      'SERVICE_REQUEST_PENDING_REMINDER',
      'PROFILE_INCOMPLETE_REMINDER',
      'PHONE_VERIFICATION_REMINDER',
      'VERIFICATION_PENDING_REMINDER',
    ] as NotificationType[];

    const [outboxCounts, reminderDeliveries, recentOutbox, upcomingBookings, expiringSubscriptions, pendingRequests, cancelled24h] = await Promise.all([
      this.prisma.notificationOutbox.groupBy({ by: ['status'], _count: { _all: true } }),
      // Deliveries carry no type of their own; the outbox row with the same key does.
      this.prisma.$queryRaw<{ status: string; channel: string; count: number }[]>`
        SELECT d."status", d."channel", COUNT(*)::int AS "count"
        FROM "notification_deliveries" d
        JOIN "notification_outbox" o ON o."eventKey" = d."eventKey"
        WHERE d."createdAt" >= ${since24h} AND o."type"::text = ANY(${reminderTypes as string[]})
        GROUP BY d."status", d."channel"`,
      this.prisma.notificationOutbox.findMany({
        where: { type: { in: reminderTypes } },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.booking.count({ where: { status: 'CONFIRMED', scheduledAt: { gt: now } } }),
      this.prisma.providerSubscription.count({ where: { status: 'ACTIVE', endDate: { gt: now, lte: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000) } } }),
      this.prisma.serviceRequest.count({ where: { status: 'OPEN', createdAt: { lte: new Date(now.getTime() - 24 * 60 * 60 * 1000) }, pendingReminderSentAt: null } }),
      this.prisma.notificationOutbox.count({ where: { createdAt: { gte: since24h }, status: 'CANCELLED', type: { in: reminderTypes } } }),
    ]);

    const total = (statuses: string[]) =>
      reminderDeliveries.filter((row) => statuses.includes(row.status)).reduce((sum, row) => sum + row.count, 0);

    return {
      generatedAt: now.toISOString(),
      windows: { upcomingBookings, expiringSubscriptionsWithin7Days: expiringSubscriptions, pendingRequestsOver24h: pendingRequests },
      outboxCounts: Object.fromEntries(outboxCounts.map((r) => [r.status, r._count._all])),
      deliveries24h: reminderDeliveries.map(({ status, channel, count }) => ({ status, channel, _count: { _all: count } })),
      summary24h: { sent: total(['SENT', 'ACCEPTED', 'DELIVERED']), failed: total(['FAILED']), cancelled: cancelled24h },
      recentOutbox,
    };
  }
}
