import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Job } from 'bullmq';
import { QUIET_WORKER } from '../common/utils/queue-worker-options';
import { PrismaService } from '../prisma/prisma.service';
import { SocketServerRegistry } from '../realtime/socket-server-registry.service';
import {
  NOTIFICATION_OUTBOX_RECOVERY_JOB,
  NOTIFICATIONS_QUEUE,
  NotificationJobData,
  NotificationsService,
} from './notifications.service';
import { NotificationChannel, priorityForType } from './notification-categories';
import { EMAIL_SENDER, EmailMessage, EmailSender, isEmailConfigured } from './channels/email-sender';
import { PUSH_SENDER, PushSender, PushSubscriptionGoneError } from './channels/push-sender';
import { SMS_SENDER, SmsSender } from './channels/sms-sender';
import { WHATSAPP_SENDER, WhatsAppSender } from './channels/whatsapp-sender';
import { notificationEmail } from './email-templates';
import { notificationLink } from './notification-links';
import { translateNotification } from './notification-templates';

interface DeliveryResult {
  status: string;
  provider?: string;
  providerMessageId?: string;
  error?: string;
}

type NotificationUser = {
  role: UserRole;
  email: string;
  emailVerified: boolean;
  phone: string | null;
  firstName: string;
  locale: string;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  notificationTimezone: string;
};

export function safePushPreviewBody(type: NotificationJobData['type'], body?: string): string | undefined {
  if (type === 'NEW_MESSAGE' || type === 'NEW_SERVICE_REQUEST') return undefined;
  return body;
}

@Processor(NOTIFICATIONS_QUEUE, QUIET_WORKER)
export class NotificationsProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationsProcessor.name);

  constructor(
    private prisma: PrismaService,
    private registry: SocketServerRegistry,
    private notifications: NotificationsService,
    @Inject(PUSH_SENDER) private pushSender: PushSender,
    @Inject(EMAIL_SENDER) private emailSender: EmailSender,
    @Inject(SMS_SENDER) private smsSender: SmsSender,
    @Inject(WHATSAPP_SENDER) private whatsappSender: WhatsAppSender,
  ) {
    super();
    this.notifications.deliver = (data) => this.dispatch(data);
  }

  async process(job: Job<NotificationJobData | Record<string, unknown>>) {
    if (job.name === NOTIFICATION_OUTBOX_RECOVERY_JOB) {
      // The database keeps this schedule now; this one is left over in Redis.
      return this.notifications.removeOldSchedules();
    }

    return this.dispatch(job.data as NotificationJobData);
  }

  private async dispatch(data: NotificationJobData) {
    if ((await this.notifications.claimOutboxEvent(data.eventKey)) === false) return null;

    const user = await this.prisma.user.findUnique({
      where: { id: data.userId },
      select: {
        role: true,
        email: true,
        emailVerified: true,
        phone: true,
        firstName: true,
        locale: true,
        quietHoursEnabled: true,
        quietHoursStart: true,
        quietHoursEnd: true,
        notificationTimezone: true,
      },
    });
    if (!user) {
      await this.notifications.completeOutboxEvent(data.eventKey, 'FAILED', 'Recipient user not found');
      return null;
    }

    const preference = await this.notifications.getEffectivePreferenceForType(data.userId, data.type);
    const copy = translateNotification({
      type: data.type,
      title: data.title,
      body: data.body,
      data: data.data,
      locale: user.locale,
    });
    const priority = data.priority ?? priorityForType(data.type);
    const quiet = this.isQuietHours(user);
    const suppressRemote = !preference.mandatory && priority !== 'critical' && quiet;
    const conversationId = typeof data.data?.conversationId === 'string' ? data.data.conversationId : undefined;
    const viewingConversation = conversationId
      ? this.registry.isViewingConversation(data.userId, conversationId)
      : false;

    const enabled = (channel: NotificationChannel) =>
      data.channels ? data.channels.includes(channel) : Boolean((preference as any)[channel]);

    let notification: { id: string } | null = null;
    if (preference.mandatory || (preference.inApp && enabled('inApp'))) {
      const notificationData = {
        userId: data.userId,
        ...(data.eventKey ? { eventKey: data.eventKey } : {}),
        ...(data.campaignKey ? { campaignKey: data.campaignKey } : {}),
        type: data.type,
        title: copy.title,
        body: copy.body,
        data: data.data as any,
      };
      const created = data.eventKey
        ? await this.prisma.notification.upsert({
            where: { userId_eventKey: { userId: data.userId, eventKey: data.eventKey } },
            // A late message keeps the day it was written.
            create: { ...notificationData, ...(data.writtenAt ? { createdAt: new Date(data.writtenAt) } : {}) },
            update: {
              type: data.type,
              title: copy.title,
              body: copy.body,
              data: data.data as any,
            },
          })
        : await this.prisma.notification.create({ data: notificationData });
      notification = created;
      this.registry.emitToRoom(SocketServerRegistry.userRoom(data.userId), 'notification:new', created);
      await this.track(data, 'in_app', { status: 'DELIVERED', providerMessageId: created.id });
    }

    const pushPayload = {
      ...(data.data ?? {}),
      ...(notification ? { notificationId: notification.id } : {}),
      priority,
    };
    const link = notificationLink(data.type, data.data, user.role);
    let retryNeeded = false;

    if (enabled('push')) {
      if (suppressRemote || viewingConversation) {
        await this.skip(data, 'push_web', 'quiet-hours-or-active-screen');
        await this.skip(data, 'push_expo', 'quiet-hours-or-active-screen');
      } else {
        const pushBody = safePushPreviewBody(data.type, copy.body);
        retryNeeded = !(await this.attempt(data, 'push_web', 'web-push', () =>
          this.dispatchWebPush(data, copy.title, pushBody, { ...pushPayload, ...(link ? { url: link.href } : {}) }),
        )) || retryNeeded;
        retryNeeded = !(await this.attempt(data, 'push_expo', 'expo', () =>
          this.dispatchExpoPush(data, copy.title, pushBody, { ...pushPayload, ...(link ? { url: link.href } : {}) }),
        )) || retryNeeded;
      }
    }

    if (enabled('email')) {
      if (suppressRemote) {
        await this.skip(data, 'email', 'quiet-hours');
      } else {
        retryNeeded = !(await this.attempt(data, 'email', 'smtp', () => this.dispatchEmail(data, user, copy.title, copy.body, link))) || retryNeeded;
      }
    }

    if (enabled('sms')) {
      if (suppressRemote) {
        await this.skip(data, 'sms', 'quiet-hours');
      } else {
        retryNeeded = !(await this.attempt(data, 'sms', 'twilio', () => this.dispatchSms(data, user, copy.body ?? copy.title))) || retryNeeded;
      }
    }

    if (enabled('whatsapp')) {
      if (suppressRemote) {
        await this.skip(data, 'whatsapp', 'quiet-hours');
      } else {
        retryNeeded = !(await this.attempt(data, 'whatsapp', 'whatsapp-cloud', () =>
          this.dispatchWhatsApp(data, user, copy.body ?? copy.title),
        )) || retryNeeded;
      }
    }

    if (retryNeeded) throw new Error(`Notification delivery failed for event ${data.eventKey ?? data.type}`);
    await this.notifications.completeOutboxEvent(data.eventKey, 'DONE');
    return notification;
  }

  private async attempt(
    data: NotificationJobData,
    channel: string,
    provider: string,
    send: () => Promise<DeliveryResult>,
  ) {
    if (data.eventKey) {
      const previous = await this.prisma.notificationDelivery.findUnique({
        where: { eventKey_channel: { eventKey: data.eventKey, channel } },
        select: { status: true },
      });
      if (previous && ['ACCEPTED', 'DELIVERED', 'SENT'].includes(previous.status)) return true;
    }

    try {
      const result = await send();
      await this.track(data, channel, { provider, ...result });
      return result.status !== 'FAILED';
    } catch (err) {
      const message = (err as Error).message;
      await this.track(data, channel, { provider, status: 'FAILED', error: message });
      this.logger.warn(`${channel} delivery failed for ${data.userId}: ${message}`);
      return false;
    }
  }

  private async skip(data: NotificationJobData, channel: string, reason: string) {
    await this.track(data, channel, { status: 'SKIPPED', error: reason });
  }

  private async track(data: NotificationJobData, channel: string, result: DeliveryResult) {
    await this.notifications
      .trackDelivery(data.eventKey, data.userId, channel, result)
      .catch((err: Error) => this.logger.warn(`Could not record ${channel} delivery: ${err.message}`));
  }

  private async dispatchWebPush(
    data: NotificationJobData,
    title: string,
    body: string | undefined,
    payload: Record<string, unknown>,
  ): Promise<DeliveryResult> {
    if (!this.pushSender.isConfigured()) return { status: 'SKIPPED', error: 'vapid-not-configured' };
    const subscriptions = await this.prisma.pushSubscription.findMany({ where: { userId: data.userId } });
    if (subscriptions.length === 0) return { status: 'SKIPPED', error: 'no-subscription' };

    let failures = 0;
    for (const subscription of subscriptions) {
      try {
        await this.pushSender.send(subscription, { title, body, data: payload });
      } catch (err) {
        failures += 1;
        if (err instanceof PushSubscriptionGoneError) {
          await this.prisma.pushSubscription.delete({ where: { id: subscription.id } }).catch(() => undefined);
        }
      }
    }
    return failures === subscriptions.length
      ? { status: 'FAILED', error: 'all-web-push-subscriptions-failed' }
      : { status: 'ACCEPTED' };
  }

  private async dispatchExpoPush(
    data: NotificationJobData,
    title: string,
    body: string | undefined,
    payload: Record<string, unknown>,
  ): Promise<DeliveryResult> {
    const subscriptions = await this.prisma.expoPushSubscription.findMany({ where: { userId: data.userId } });
    if (subscriptions.length === 0) return { status: 'SKIPPED', error: 'no-subscription' };

    let accepted = 0;
    for (let index = 0; index < subscriptions.length; index += 100) {
      const batch = subscriptions.slice(index, index + 100);
      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(process.env.EXPO_PROJECT_ID ? { 'X-Expo-Project-Id': process.env.EXPO_PROJECT_ID } : {}),
        },
        body: JSON.stringify(
          batch.map((subscription) => ({
            to: subscription.token,
            title,
            body: body ?? title,
            data: payload,
            sound: 'default',
          })),
        ),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error(`Expo push API returned ${response.status}`);
      const result = (await response.json()) as {
        data?: Array<{ status?: string; id?: string; details?: { error?: string } }>;
      };
      const tickets = result.data ?? [];
      accepted += tickets.filter((ticket) => ticket.status === 'ok').length;
      const invalidTokens = tickets
        .flatMap((ticket, ticketIndex) => {
          const error = ticket.details?.error;
          return ticket.status === 'error' && error === 'DeviceNotRegistered' ? [batch[ticketIndex]?.token] : [];
        })
        .filter((token): token is string => Boolean(token));
      if (invalidTokens.length) {
        await this.prisma.expoPushSubscription
          .deleteMany({ where: { token: { in: invalidTokens } } })
          .catch(() => undefined);
      }
    }
    return accepted > 0 ? { status: 'ACCEPTED' } : { status: 'FAILED', error: 'expo-rejected-all-tickets' };
  }

  private async dispatchEmail(
    data: NotificationJobData,
    user: NotificationUser,
    title: string,
    body: string | undefined,
    link: ReturnType<typeof notificationLink>,
  ): Promise<DeliveryResult> {
    if (!isEmailConfigured()) return { status: 'SKIPPED', error: 'smtp-not-configured' };
    if (!user.emailVerified) return { status: 'SKIPPED', error: 'email-not-verified' };

    const message: EmailMessage = link
      ? notificationEmail({
          to: user.email,
          title,
          body,
          recipientName: user.firstName,
          link,
        })
      : { to: user.email, subject: title, body: body ?? title };
    await this.emailSender.send(message);
    return { status: 'ACCEPTED' };
  }

  private async dispatchSms(data: NotificationJobData, user: NotificationUser, body: string): Promise<DeliveryResult> {
    if (!this.smsSender.isConfigured()) return { status: 'SKIPPED', error: 'sms-not-configured' };
    if (!user.phone) return { status: 'SKIPPED', error: 'no-phone' };
    const result = await this.smsSender.send({ to: user.phone, body: body.slice(0, 1600) });
    return { status: 'ACCEPTED', providerMessageId: result.providerMessageId };
  }

  private async dispatchWhatsApp(
    data: NotificationJobData,
    user: NotificationUser,
    body: string,
  ): Promise<DeliveryResult> {
    if (!this.whatsappSender.isConfigured()) return { status: 'SKIPPED', error: 'whatsapp-not-configured' };
    if (!user.phone) return { status: 'SKIPPED', error: 'no-phone' };
    const result = await this.whatsappSender.send({ to: user.phone, body: body.slice(0, 4000) });
    return { status: 'ACCEPTED', providerMessageId: result.providerMessageId };
  }

  private isQuietHours(user: Pick<NotificationUser, 'quietHoursEnabled' | 'quietHoursStart' | 'quietHoursEnd' | 'notificationTimezone'>) {
    if (!user.quietHoursEnabled) return false;
    try {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: user.notificationTimezone || 'UTC',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).formatToParts(new Date());
      const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? '0');
      const minute = Number(parts.find((part) => part.type === 'minute')?.value ?? '0');
      const current = hour * 60 + minute;
      const start = this.timeToMinutes(user.quietHoursStart);
      const end = this.timeToMinutes(user.quietHoursEnd);
      return start <= end ? current >= start && current < end : current >= start || current < end;
    } catch {
      return false;
    }
  }

  private timeToMinutes(value: string): number {
    const [hour, minute] = value.split(':').map(Number);
    return hour * 60 + minute;
  }
}
