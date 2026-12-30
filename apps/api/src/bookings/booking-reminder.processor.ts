import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { hasTime } from '../common/kigali-day';
import { NotificationsService } from '../notifications/notifications.service';
import { ScheduledTasksService } from '../common/services/scheduled-tasks.service';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

const WINDOWS = [
  { key: 'reminder24hSentAt' as const, ms: 24 * HOUR, label: '24 hours' },
  { key: 'reminder2hSentAt' as const, ms: 2 * HOUR, label: '2 hours' },
  { key: 'reminder30mSentAt' as const, ms: 30 * MINUTE, label: '30 minutes' },
];

/**
 * When only a day was agreed, midnight UTC is stored (02:00 in Kigali), so "2 hours before" would come at night.
 * Those jobs get one reminder, between 08:00 and 21:00 on the day before.
 */
const DAY_ONLY = { from: 18 * HOUR, until: 5 * HOUR };

// Runs every 5 minutes (ScheduledTasksService). Sends 24h/2h/30m
// reminders for CONFIRMED upcoming bookings. Idempotent per-window via
// per-window sent-at columns; rechecks status before sending.
@Injectable()
export class BookingReminderProcessor implements OnModuleInit {
  private readonly logger = new Logger(BookingReminderProcessor.name);

  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    private tasks: ScheduledTasksService,
  ) {}

  onModuleInit() {
    this.tasks.register('booking-reminders', { everyMinutes: 5 }, () => this.run());
  }

  async run() {
    const now = new Date();
    let reminded = 0;

    for (const window of WINDOWS) {
      const due = await this.prisma.booking.findMany({
        where: {
          status: 'CONFIRMED',
          scheduledAt: { gt: now, lte: new Date(now.getTime() + window.ms) },
          [window.key]: null,
        },
        include: {
          client: { select: { userId: true } },
          provider: { select: { userId: true, businessName: true } },
          serviceRequest: { select: { title: true, service: { select: { name: true } } } },
        },
        take: 100,
      });

      for (const booking of due) {
        if (!booking.scheduledAt) continue;
        const msLeft = booking.scheduledAt.getTime() - now.getTime();
        if (msLeft <= 0) continue;
        const timed = hasTime(booking.scheduledAt);
        if (!timed && (window.key !== 'reminder24hSentAt' || msLeft > DAY_ONLY.from || msLeft <= DAY_ONLY.until)) continue;
        // After downtime avoid blasting all windows at once: only send windows whose
        // interval is still meaningful (within window) and skip coarser windows when a
        // finer window is also due (e.g. 10 min left => send 30m only).
        if (window.key === 'reminder24hSentAt' && msLeft <= 2 * HOUR) continue;
        if (window.key === 'reminder2hSentAt' && msLeft <= 30 * MINUTE) continue;

        const claimed = await this.prisma.booking.updateMany({
          where: { id: booking.id, status: 'CONFIRMED', [window.key]: null },
          data: { [window.key]: now, reminderSentAt: now },
        });
        if (claimed.count === 0) continue;

        const when = timed
          ? `in about ${window.label} (${booking.scheduledAt.toLocaleString('en-RW', { timeZone: 'Africa/Kigali' })})`
          : `tomorrow (${booking.scheduledAt.toLocaleDateString('en-RW', { timeZone: 'UTC' })})`;
        const service = booking.serviceRequest?.service?.name ?? booking.serviceRequest?.title ?? 'your booking';
        const data = { bookingId: booking.id, reminder: window.key, scheduledAt: booking.scheduledAt.toISOString() };

        await this.notifications.notify({
          userId: booking.client.userId,
          type: 'BOOKING_REMINDER',
          title: 'Upcoming booking reminder',
          body: `Your ${service} booking with ${booking.provider.businessName} is ${when}.`,
          data,
          eventKey: `booking:${booking.id}:${window.key}`,
          dedupeKey: `booking:${booking.id}:${window.key}`,
        });
        await this.notifications.notify({
          userId: booking.provider.userId,
          type: 'BOOKING_REMINDER',
          title: 'Upcoming booking reminder',
          body: `You have a ${service} booking ${when}.`,
          data,
          eventKey: `booking:${booking.id}:${window.key}:provider`,
          dedupeKey: `booking:${booking.id}:${window.key}:provider`,
        });
        reminded += 2;
      }
    }

    this.logger.log(`Booking reminder sweep: ${reminded} notification(s) sent`);
    return { reminded };
  }
}
