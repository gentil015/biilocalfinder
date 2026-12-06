import { Processor, WorkerHost } from '@nestjs/bullmq';
import { InjectQueue } from '@nestjs/bullmq';
import { Logger, OnModuleInit } from '@nestjs/common';
import { Job, Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from './notifications.service';

export const REMINDERS_QUEUE = 'reminders';
const REMINDERS_JOB = 'sweep';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function serviceName(request: { service?: { name: string | null } | null; title?: string | null } | null | undefined) {
  return request?.service?.name ?? request?.title ?? 'your service';
}

function personName(user?: { firstName?: string | null; lastName?: string | null } | null) {
  const name = `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim();
  return name || 'there';
}

@Processor(REMINDERS_QUEUE)
export class RemindersProcessor extends WorkerHost implements OnModuleInit {
  private readonly logger = new Logger(RemindersProcessor.name);

  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    @InjectQueue(REMINDERS_QUEUE) private queue: Queue,
  ) {
    super();
  }

  async onModuleInit() {
    try {
      await this.queue.upsertJobScheduler(
        'reminders-every-5-min',
        { every: 5 * MINUTE },
        { name: REMINDERS_JOB },
      );
    } catch (err) {
      this.logger.warn(`Could not schedule reminders sweep: ${(err as Error).message}`);
    }
  }

  async process(job: Job) {
    if (job.name !== REMINDERS_JOB) return { ignored: true };
    const now = new Date();
    const [pendingResponses, reviewRequests, subscriptions, messages, requests, profiles] = await Promise.all([
      this.pendingProviderResponses(now),
      this.reviewReminders(now),
      this.subscriptionReminders(now),
      this.unreadMessageReminders(now),
      this.pendingRequestReminders(now),
      this.accountReminders(now),
    ]);
    const result = { pendingResponses, reviewRequests, subscriptions, messages, requests, profiles, at: now.toISOString() };
    this.logger.log(`Reminders sweep: ${JSON.stringify(result)}`);
    return result;
  }

  private async pendingProviderResponses(now: Date) {
    const cutoff = new Date(now.getTime() - 2 * HOUR);
    const due = await this.prisma.booking.findMany({
      where: {
        status: 'REQUESTED',
        createdAt: { lte: cutoff },
        pendingResponseReminderSentAt: null,
      },
      include: {
        provider: { select: { userId: true, businessName: true } },
        serviceRequest: { select: { title: true, service: { select: { name: true } } } },
      },
      take: 100,
    });
    let sent = 0;
    for (const booking of due) {
      const claimed = await this.prisma.booking.updateMany({
        where: { id: booking.id, status: 'REQUESTED', pendingResponseReminderSentAt: null },
        data: { pendingResponseReminderSentAt: now },
      });
      if (claimed.count === 0) continue;
      await this.notifications.notify({
        userId: booking.provider.userId,
        type: 'BOOKING_PENDING_RESPONSE_REMINDER',
        title: 'Booking needs your response',
        body: `A booking request for ${serviceName(booking.serviceRequest)} is still waiting for your response.`,
        data: { bookingId: booking.id, requestId: booking.serviceRequestId },
        eventKey: `booking:${booking.id}:pending-response`,
        dedupeKey: `booking:${booking.id}:pending-response`,
      });
      sent++;
    }
    return sent;
  }

  private async reviewReminders(now: Date) {
    let sent = 0;
    const firstDue = await this.prisma.booking.findMany({
      where: {
        status: 'COMPLETED',
        completedAt: { not: null, lte: new Date(now.getTime() - 2 * HOUR) },
        reviewRequestSentAt: null,
        review: { is: null },
      },
      include: {
        client: { select: { userId: true } },
        serviceRequest: { select: { title: true, service: { select: { name: true } } } },
      },
      take: 100,
    });
    for (const booking of firstDue) {
      if (!booking.completedAt) continue;
      const review = await this.prisma.review.findUnique({ where: { bookingId: booking.id }, select: { id: true } });
      if (review) continue;
      const claimed = await this.prisma.booking.updateMany({
        where: { id: booking.id, status: 'COMPLETED', reviewRequestSentAt: null },
        data: { reviewRequestSentAt: now },
      });
      if (claimed.count === 0) continue;
      await this.notifications.notify({
        userId: booking.client.userId,
        type: 'REVIEW_REQUEST',
        title: 'How was your service?',
        body: `Please rate your recent ${serviceName(booking.serviceRequest)} service. Your review helps others choose with confidence.`,
        data: { bookingId: booking.id, providerId: booking.providerId },
        eventKey: `booking:${booking.id}:review-request`,
        dedupeKey: `booking:${booking.id}:review-request`,
      });
      sent++;
    }

    const followUpDue = await this.prisma.booking.findMany({
      where: {
        status: 'COMPLETED',
        reviewRequestSentAt: { not: null, lte: new Date(now.getTime() - 24 * HOUR) },
        reviewFollowUpSentAt: null,
        review: { is: null },
      },
      include: {
        client: { select: { userId: true } },
        serviceRequest: { select: { title: true, service: { select: { name: true } } } },
      },
      take: 100,
    });
    for (const booking of followUpDue) {
      const review = await this.prisma.review.findUnique({ where: { bookingId: booking.id }, select: { id: true } });
      if (review) continue;
      const claimed = await this.prisma.booking.updateMany({
        where: { id: booking.id, status: 'COMPLETED', reviewFollowUpSentAt: null, reviewRequestSentAt: { not: null } },
        data: { reviewFollowUpSentAt: now },
      });
      if (claimed.count === 0) continue;
      await this.notifications.notify({
        userId: booking.client.userId,
        type: 'REVIEW_REQUEST',
        title: 'Quick reminder to leave a review',
        body: `If you have a moment, please rate your recent ${serviceName(booking.serviceRequest)} service.`,
        data: { bookingId: booking.id, providerId: booking.providerId, followUp: true },
        eventKey: `booking:${booking.id}:review-followup`,
        dedupeKey: `booking:${booking.id}:review-followup`,
      });
      sent++;
    }
    return sent;
  }

  private async subscriptionReminders(now: Date) {
    let sent = 0;
    const activeDue = await this.prisma.providerSubscription.findMany({
      where: { status: 'ACTIVE', endDate: { not: null, gt: now } },
      include: { provider: { select: { userId: true } }, plan: { select: { name: true, price: true } } },
      take: 200,
    });
    for (const sub of activeDue) {
      if (!sub.endDate) continue;
      if (this.isFreePlan(sub.plan)) continue;
      const msLeft = sub.endDate.getTime() - now.getTime();
      const checks = [
        { key: 'reminder7dSentAt' as const, within: 7 * DAY, label: '7 days' },
        { key: 'reminder3dSentAt' as const, within: 3 * DAY, label: '3 days' },
        { key: 'reminder1dSentAt' as const, within: 1 * DAY, label: '1 day' },
      ];
      for (const check of checks) {
        if (msLeft > check.within || (sub as any)[check.key]) continue;
        const claimed = await this.prisma.providerSubscription.updateMany({
          where: { id: sub.id, status: 'ACTIVE', [check.key]: null },
          data: { [check.key]: now },
        });
        if (claimed.count === 0) continue;
        await this.notifications.notify({
          userId: sub.provider.userId,
          type: 'SUBSCRIPTION_EXPIRING',
          title: 'Subscription expiring soon',
          body: `Your ${sub.plan.name} plan expires in ${check.label}. Renew to keep your provider features active.`,
          data: { subscriptionId: sub.id, planName: sub.plan.name, endsAt: sub.endDate.toISOString(), window: check.label },
          eventKey: `subscription:${sub.id}:${check.key}`,
          dedupeKey: `subscription:${sub.id}:${check.key}`,
        });
        sent++;
      }
    }

    const expired = await this.prisma.providerSubscription.findMany({
      where: { status: 'EXPIRED', endDate: { not: null, lte: now }, expiredNoticeSentAt: null },
      include: { provider: { select: { userId: true } }, plan: { select: { name: true, price: true } } },
      take: 200,
    });
    for (const sub of expired) {
      if (this.isFreePlan(sub.plan)) continue;
      const claimed = await this.prisma.providerSubscription.updateMany({
        where: { id: sub.id, status: 'EXPIRED', expiredNoticeSentAt: null },
        data: { expiredNoticeSentAt: now },
      });
      if (claimed.count === 0) continue;
      await this.notifications.notify({
        userId: sub.provider.userId,
        type: 'SUBSCRIPTION_EXPIRED',
        title: 'Subscription expired',
        body: `Your ${sub.plan.name} plan has expired. Renew to restore your provider visibility and features.`,
        data: { subscriptionId: sub.id, planName: sub.plan.name },
        eventKey: `subscription:${sub.id}:expired`,
        dedupeKey: `subscription:${sub.id}:expired`,
      });
      sent++;
    }

    const followUps = await this.prisma.providerSubscription.findMany({
      where: {
        status: 'EXPIRED',
        expiredNoticeSentAt: { not: null, lte: new Date(now.getTime() - 2 * DAY) },
        followUpSentAt: null,
      },
      include: { provider: { select: { userId: true } }, plan: { select: { name: true, price: true } } },
      take: 200,
    });
    for (const sub of followUps) {
      if (this.isFreePlan(sub.plan)) continue;
      const hasActivePaid = await this.prisma.providerSubscription.findFirst({
        where: { providerId: sub.providerId, status: 'ACTIVE', endDate: { gt: now } },
        include: { plan: { select: { name: true, price: true } } },
      });
      if (hasActivePaid && !this.isFreePlan(hasActivePaid.plan)) continue;
      const claimed = await this.prisma.providerSubscription.updateMany({
        where: { id: sub.id, status: 'EXPIRED', followUpSentAt: null },
        data: { followUpSentAt: now },
      });
      if (claimed.count === 0) continue;
      await this.notifications.notify({
        userId: sub.provider.userId,
        type: 'SUBSCRIPTION_EXPIRED',
        title: 'Renew your subscription',
        body: `Your ${sub.plan.name} plan is still expired. Renew when you're ready to continue reaching customers.`,
        data: { subscriptionId: sub.id, planName: sub.plan.name, followUp: true },
        eventKey: `subscription:${sub.id}:followup`,
        dedupeKey: `subscription:${sub.id}:followup`,
      });
      sent++;
    }
    return sent;
  }

  private isFreePlan(plan: { name: string; price: unknown } | null | undefined) {
    if (!plan) return true;
    const name = (plan.name || '').toUpperCase();
    const price = Number(plan.price ?? 0);
    return name === 'FREE' || price <= 0;
  }

  private async unreadMessageReminders(now: Date) {
    const cutoff = new Date(now.getTime() - 2 * HOUR);
    const conversations = await this.prisma.conversation.findMany({
      where: {
        unreadReminderSentAt: null,
        messages: { some: { createdAt: { lte: cutoff } } },
      },
      select: {
        id: true,
        serviceRequest: { select: { title: true } },
        participants: {
          select: {
            clientId: true,
            providerId: true,
            lastReadAt: true,
            client: { select: { userId: true } },
            provider: { select: { userId: true } },
          },
        },
        messages: { orderBy: { createdAt: 'desc' }, take: 1, select: { senderId: true, createdAt: true } },
      },
      take: 100,
    });
    let sent = 0;
    for (const conv of conversations) {
      const last = conv.messages[0];
      if (!last || last.createdAt > cutoff) continue;
      for (const participant of conv.participants) {
        const userId = participant.client?.userId ?? participant.provider?.userId;
        if (!userId || userId === last.senderId) continue;
        const lastRead = participant.lastReadAt?.getTime() ?? 0;
        if (lastRead >= last.createdAt.getTime()) continue;
        const claimed = await this.prisma.conversation.updateMany({
          where: { id: conv.id, unreadReminderSentAt: null },
          data: { unreadReminderSentAt: now },
        });
        if (claimed.count === 0) break;
        await this.notifications.notify({
          userId,
          type: 'MESSAGE_UNREAD_REMINDER',
          title: 'Unread messages',
          body: conv.serviceRequest?.title
            ? `You have unread messages about "${conv.serviceRequest.title}".`
            : 'You have unread messages waiting for your reply.',
          data: { conversationId: conv.id },
          eventKey: `conversation:${conv.id}:unread:${userId}:${now.toISOString().slice(0, 10)}`,
          dedupeKey: `conversation:${conv.id}:unread:${userId}:${now.toISOString().slice(0, 10)}`,
        });
        sent++;
        break;
      }
    }
    return sent;
  }

  private async pendingRequestReminders(now: Date) {
    const cutoff = new Date(now.getTime() - 24 * HOUR);
    const requests = await this.prisma.serviceRequest.findMany({
      where: {
        status: 'OPEN',
        createdAt: { lte: cutoff },
        pendingReminderSentAt: null,
      },
      include: {
        service: { select: { name: true } },
        provider: { select: { userId: true } },
      },
      take: 100,
    });
    let sent = 0;
    for (const request of requests) {
      let targetUserId: string | null = request.provider?.userId ?? null;
      if (!targetUserId) {
        // broadcast request: remind up to first 3 matched providers (lightweight)
        const matches = await this.prisma.serviceRequestProviderMatch.findMany({
          where: { serviceRequestId: request.id },
          include: { provider: { select: { userId: true } } },
          take: 3,
        });
        for (const match of matches) {
          await this.notifications.notify({
            userId: match.provider.userId,
            type: 'SERVICE_REQUEST_PENDING_REMINDER',
            title: 'Pending service request',
            body: `A ${serviceName(request)} request is still waiting for a response.`,
            data: { requestId: request.id },
            eventKey: `request:${request.id}:pending:${match.provider.userId}`,
            dedupeKey: `request:${request.id}:pending:${match.provider.userId}`,
          });
          sent++;
        }
        await this.prisma.serviceRequest.updateMany({ where: { id: request.id, pendingReminderSentAt: null }, data: { pendingReminderSentAt: now } });
        continue;
      }
      const claimed = await this.prisma.serviceRequest.updateMany({
        where: { id: request.id, pendingReminderSentAt: null, status: 'OPEN' },
        data: { pendingReminderSentAt: now },
      });
      if (claimed.count === 0) continue;
      await this.notifications.notify({
        userId: targetUserId,
        type: 'SERVICE_REQUEST_PENDING_REMINDER',
        title: 'Pending service request',
        body: `A ${serviceName(request)} request is still waiting for your response.`,
        data: { requestId: request.id },
        eventKey: `request:${request.id}:pending`,
        dedupeKey: `request:${request.id}:pending`,
      });
      sent++;
    }
    return sent;
  }

  private async accountReminders(now: Date) {
    const cutoff = new Date(now.getTime() - 24 * HOUR);
    let sent = 0;

    const phoneUsers = await this.prisma.user.findMany({
      where: {
        status: 'ACTIVE',
        phone: { not: null },
        phoneVerified: false,
        phoneReminderSentAt: null,
        createdAt: { lte: cutoff },
      },
      select: { id: true },
      take: 100,
    });
    for (const user of phoneUsers) {
      const claimed = await this.prisma.user.updateMany({
        where: { id: user.id, phoneReminderSentAt: null, phoneVerified: false },
        data: { phoneReminderSentAt: now },
      });
      if (claimed.count === 0) continue;
      await this.notifications.notify({
        userId: user.id,
        type: 'PHONE_VERIFICATION_REMINDER',
        title: 'Verify your phone number',
        body: 'Verify your phone number to secure your account and receive important updates.',
        data: { kind: 'phone_verification' },
        eventKey: `user:${user.id}:phone-reminder`,
        dedupeKey: `user:${user.id}:phone-reminder`,
      });
      sent++;
    }

    const providers = await this.prisma.provider.findMany({
      where: {
        user: { status: 'ACTIVE', profileReminderSentAt: null, createdAt: { lte: cutoff } },
        OR: [{ bio: null }, { bio: '' }, { locationId: null }, { services: { none: {} } }],
      },
      select: { id: true, userId: true, bio: true, locationId: true, services: { select: { id: true }, take: 1 } },
      take: 100,
    });
    for (const provider of providers) {
      const incomplete = !provider.bio?.trim() || !provider.locationId || provider.services.length === 0;
      if (!incomplete) continue;
      const claimed = await this.prisma.user.updateMany({
        where: { id: provider.userId, profileReminderSentAt: null },
        data: { profileReminderSentAt: now },
      });
      if (claimed.count === 0) continue;
      await this.notifications.notify({
        userId: provider.userId,
        type: 'PROFILE_INCOMPLETE_REMINDER',
        title: 'Complete your profile',
        body: 'Add your service details, location, and bio so customers can trust and contact you more easily.',
        data: { providerId: provider.id },
        eventKey: `user:${provider.userId}:profile-reminder`,
        dedupeKey: `user:${provider.userId}:profile-reminder`,
      });
      sent++;
    }

    const pendingVerifications = await this.prisma.verificationRecord.findMany({
      where: {
        status: { in: ['PENDING', 'UNVERIFIED', 'REJECTED'] },
        createdAt: { lte: cutoff },
        provider: { user: { status: 'ACTIVE', verificationReminderSentAt: null } },
      },
      select: { id: true, providerId: true, provider: { select: { userId: true } } },
      take: 100,
    });
    const seenUsers = new Set<string>();
    for (const record of pendingVerifications) {
      if (seenUsers.has(record.provider.userId)) continue;
      seenUsers.add(record.provider.userId);
      const claimed = await this.prisma.user.updateMany({
        where: { id: record.provider.userId, verificationReminderSentAt: null },
        data: { verificationReminderSentAt: now },
      });
      if (claimed.count === 0) continue;
      await this.notifications.notify({
        userId: record.provider.userId,
        type: 'VERIFICATION_PENDING_REMINDER',
        title: 'Verification still pending',
        body: 'Your verification is still incomplete. Submit the required details to build trust with customers.',
        data: { providerId: record.providerId },
        eventKey: `user:${record.provider.userId}:verification-reminder`,
        dedupeKey: `user:${record.provider.userId}:verification-reminder`,
      });
      sent++;
    }

    return sent;
  }
}
