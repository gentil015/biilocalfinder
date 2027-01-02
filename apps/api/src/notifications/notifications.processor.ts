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
import { NOTIFICATION_TYPE_CATEGORY, NotificationChannel, NotificationPriority, priorityForType } from './notification-categories';
import { EMAIL_SENDER, EmailMessage, EmailSender, isEmailConfigured } from './channels/email-sender';
import { PUSH_SENDER, PushMessage, PushSender, PushSubscriptionGoneError } from './channels/push-sender';
import { SMS_SENDER, SmsSender } from './channels/sms-sender';
import { WHATSAPP_SENDER, WhatsAppSender } from './channels/whatsapp-sender';
import { notificationEmail } from './email-templates';
import { notificationLink } from './notification-links';
import { stepsOf, tipList } from './provider-tips';
import { translateNotification } from './notification-templates';
import { NotificationContextService } from './notification-context.service';
import { NotificationAction, notificationActions, phoneChannel } from './notification-actions';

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

interface RichPush {
  title: string;
  body?: string;
  payload: Record<string, unknown>;
  actions: NotificationAction[];
  priority: NotificationPriority;
  unread: number;
}

/** An SMS or WhatsApp message about a job waits until the morning. */
const NIGHT = { quietHoursEnabled: true, quietHoursStart: '21:00', quietHoursEnd: '06:30' };

/** Phones load pictures themselves, so only a public web address works. */
const picture = (value: unknown) => (typeof value === 'string' && /^https?:\/\//.test(value) ? value : undefined);

/** Opening this address tells us that the message was useful. */
function tracked(href: string, notificationId?: string) {
  if (!notificationId) return href;
  const url = new URL(href);
  url.searchParams.set('n', notificationId);
  return url.toString();
}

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
    private context: NotificationContextService,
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

  private async dispatch(message: NotificationJobData) {
    if ((await this.notifications.claimOutboxEvent(message.eventKey)) === false) return null;

    const user = await this.prisma.user.findUnique({
      where: { id: message.userId },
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
      await this.notifications.completeOutboxEvent(message.eventKey, 'FAILED', 'Recipient user not found');
      return null;
    }

    const data: NotificationJobData = {
      ...message,
      data: await this.context.fill(message.type, message.userId, message.data, user.notificationTimezone),
    };
    const preference = await this.notifications.getEffectivePreferenceForType(data.userId, data.type);
    const copy = translateNotification({
      type: data.type,
      title: data.title,
      body: data.body,
      data: data.data,
      locale: user.locale,
    });
    const priority = data.priority ?? priorityForType(data.type);
    const quietMinutes = this.quietMinutesLeft(user);
    const suppressRemote = !preference.mandatory && priority !== 'critical' && quietMinutes > 0;
    const conversationId = typeof data.data?.conversationId === 'string' ? data.data.conversationId : undefined;
    const viewingConversation = conversationId
      ? this.registry.isViewingConversation(data.userId, conversationId)
      : false;

    // An admin can choose the channels, but never one that the person turned off.
    const enabled = (channel: NotificationChannel) =>
      data.channels
        ? data.channels.includes(channel) && (preference.mandatory || !preference.chosen || Boolean(preference[channel]))
        : Boolean(preference[channel]);

    // Set when an earlier try, or the quiet hours, already put it in the list.
    const listed = data.eventKey
      ? await this.prisma.notification.findUnique({
          where: { userId_eventKey: { userId: data.userId, eventKey: data.eventKey } },
          select: { readAt: true },
        })
      : null;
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
      if (!listed) this.registry.emitToRoom(SocketServerRegistry.userRoom(data.userId), 'notification:new', created);
      await this.track(data, 'in_app', { status: 'DELIVERED', providerMessageId: created.id });
    }

    const actions = notificationActions(data.type, data.data, user.role, user.locale).map((action) => ({
      ...action,
      // Asking for fewer messages does not mean that this one was useful.
      href: action.id === 'fewer' ? action.href : tracked(action.href, notification?.id),
    }));
    const target = notificationLink(data.type, data.data, user.role);
    const link = { ...target, href: tracked(target.href, notification?.id) };
    const pushPayload = {
      ...(data.data ?? {}),
      ...(notification ? { notificationId: notification.id } : {}),
      type: data.type,
      priority,
      url: link.href,
      actions,
    };
    let retryNeeded = false;

    if (suppressRemote && !listed?.readAt && data.type !== 'BOOKING_REMINDER') {
      // In the list now; the alert, email or SMS waits until the night is over.
      const waiting = (['push', 'email', 'sms', 'whatsapp'] as const).some((channel) => enabled(channel));
      if (waiting && (await this.notifications.postpone(data.eventKey, new Date(Date.now() + quietMinutes * 60_000)))) {
        return notification;
      }
    }

    if (enabled('push')) {
      if (suppressRemote || viewingConversation || listed?.readAt) {
        const reason = listed?.readAt ? 'already-read' : 'quiet-hours-or-active-screen';
        await this.skip(data, 'push_web', reason);
        await this.skip(data, 'push_expo', reason);
      } else {
        const push: RichPush = {
          title: copy.title,
          body: safePushPreviewBody(data.type, copy.body),
          payload: pushPayload,
          actions,
          priority,
          unread: await this.prisma.notification.count({ where: { userId: data.userId, archivedAt: null, readAt: null } }),
        };
        retryNeeded = !(await this.attempt(data, 'push_web', 'web-push', () => this.dispatchWebPush(data, push))) || retryNeeded;
        retryNeeded = !(await this.attempt(data, 'push_expo', 'expo', () => this.dispatchExpoPush(data, push))) || retryNeeded;
      }
    }

    if (enabled('email')) {
      if (suppressRemote) {
        await this.skip(data, 'email', 'quiet-hours');
      } else {
        retryNeeded = !(await this.attempt(data, 'email', 'smtp', () => this.dispatchEmail(data, user, copy.title, copy.body, link, notification?.id))) || retryNeeded;
      }
    }

    // A new job goes to the phone in its own way: short, with an answer, and not at night.
    const jobAlert = data.type === 'NEW_SERVICE_REQUEST' && this.notifications.sendJobToPhone;
    const allowed = !data.channels || data.channels.includes('sms') || data.channels.includes('whatsapp');
    const phoneWait = Math.max(quietMinutes, this.quietMinutesLeft({ ...user, ...NIGHT }));
    if (jobAlert && allowed && !phoneWait) {
      // Someone who already opened it needs no message that costs money.
      if (listed?.readAt) await this.skip(data, 'phone', 'already-read');
      else retryNeeded = !(await this.attempt(data, 'phone', 'job-alert', () => jobAlert(data.userId, data.data))) || retryNeeded;
    }

    if (!jobAlert && enabled('sms')) {
      if (suppressRemote) {
        await this.skip(data, 'sms', 'quiet-hours');
      } else {
        retryNeeded = !(await this.attempt(data, 'sms', 'twilio', () => this.dispatchSms(data, user, copy.body ?? copy.title))) || retryNeeded;
      }
    }

    if (!jobAlert && enabled('whatsapp')) {
      if (suppressRemote) {
        await this.skip(data, 'whatsapp', 'quiet-hours');
      } else {
        retryNeeded = !(await this.attempt(data, 'whatsapp', 'whatsapp-cloud', () =>
          this.dispatchWhatsApp(data, user, copy.body ?? copy.title),
        )) || retryNeeded;
      }
    }

    if (retryNeeded) throw new Error(`Notification delivery failed for event ${data.eventKey ?? data.type}`);
    // The channels above are done and are not repeated; only the phone waits for the morning.
    if (jobAlert && allowed && phoneWait && (await this.notifications.postpone(data.eventKey, new Date(Date.now() + phoneWait * 60_000)))) {
      return notification;
    }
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
    push: RichPush,
  ): Promise<DeliveryResult> {
    if (!this.pushSender.isConfigured()) return { status: 'SKIPPED', error: 'vapid-not-configured' };
    const subscriptions = await this.prisma.pushSubscription.findMany({ where: { userId: data.userId } });
    if (subscriptions.length === 0) return { status: 'SKIPPED', error: 'no-subscription' };

    const chatId = data.type === 'NEW_MESSAGE' ? data.data?.conversationId : undefined;
    const message: PushMessage = {
      title: push.title,
      body: push.body,
      data: push.payload,
      icon: picture(push.payload.avatarUrl),
      image: picture(push.payload.imageUrl),
      actions: push.actions,
      tag: chatId ? `chat:${chatId}` : String(push.payload.notificationId ?? data.eventKey ?? ''),
      unread: push.unread,
      urgent: push.priority === 'critical' || push.priority === 'high',
    };
    let failures = 0;
    for (const subscription of subscriptions) {
      try {
        await this.pushSender.send(subscription, message);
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
    push: RichPush,
  ): Promise<DeliveryResult> {
    const subscriptions = await this.prisma.expoPushSubscription.findMany({ where: { userId: data.userId } });
    if (subscriptions.length === 0) return { status: 'SKIPPED', error: 'no-subscription' };

    const urgent = push.priority === 'critical' || push.priority === 'high';
    const image = picture(push.payload.imageUrl);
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
            title: push.title,
            body: push.body ?? push.title,
            data: push.payload,
            sound: 'default',
            badge: push.unread,
            priority: urgent ? 'high' : 'default',
            channelId: phoneChannel(data.type, NOTIFICATION_TYPE_CATEGORY[data.type]),
            // The app knows these button sets by name: see its notifications/actions.ts.
            ...(push.actions.length ? { categoryId: push.actions.map((action) => action.id).join('_') } : {}),
            ...(image ? { richContent: { image } } : {}),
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
    notificationId?: string,
  ): Promise<DeliveryResult> {
    if (!isEmailConfigured()) return { status: 'SKIPPED', error: 'smtp-not-configured' };
    if (!user.emailVerified) return { status: 'SKIPPED', error: 'email-not-verified' };

    const left = data.type === 'PROVIDER_TIP' ? stepsOf(data.data) : [];
    if (left.length) {
      const list = tipList(left, user.locale);
      const steps = list.steps.map(({ step, title, body }) => {
        const [todo] = notificationActions(data.type, { step }, user.role, user.locale);
        return { title, body, link: { label: todo.label, href: tracked(todo.href, notificationId) } };
      });
      await this.emailSender.send(
        notificationEmail({ to: user.email, title: list.subject, body: list.intro, recipientName: user.firstName, steps, locale: user.locale }),
      );
      return { status: 'ACCEPTED' };
    }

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

  /** Minutes until this person's quiet hours end; 0 outside them. */
  private quietMinutesLeft(user: Pick<NotificationUser, 'quietHoursEnabled' | 'quietHoursStart' | 'quietHoursEnd' | 'notificationTimezone'>) {
    if (!user.quietHoursEnabled) return 0;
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
      const quiet = start <= end ? current >= start && current < end : current >= start || current < end;
      return quiet ? (end - current + 24 * 60) % (24 * 60) : 0;
    } catch {
      return 0;
    }
  }

  private timeToMinutes(value: string): number {
    const [hour, minute] = value.split(':').map(Number);
    return hour * 60 + minute;
  }
}
