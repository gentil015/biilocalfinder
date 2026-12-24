import { Processor, WorkerHost } from '@nestjs/bullmq';
import { InjectQueue } from '@nestjs/bullmq';
import { Logger, OnModuleInit } from '@nestjs/common';
import { Job, Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { runInBackground } from '../common/utils/background';

export const BOOKING_REMINDER_QUEUE = 'booking-reminders';
const REMIND_JOB = 'remind';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

const WINDOWS = [
  { key: 'reminder24hSentAt' as const, ms: 24 * HOUR, label: '24 hours' },
  { key: 'reminder2hSentAt' as const, ms: 2 * HOUR, label: '2 hours' },
  { key: 'reminder30mSentAt' as const, ms: 30 * MINUTE, label: '30 minutes' },
];

// Runs every 5 minutes (DB-backed via BullMQ job scheduler). Sends 24h/2h/30m
// reminders for CONFIRMED upcoming bookings. Idempotent per-window via
// per-window sent-at columns; rechecks status before sending.
@Processor(BOOKING_REMINDER_QUEUE)
export class BookingReminderProcessor extends WorkerHost implements OnModuleInit {
  private readonly logger = new Logger(BookingReminderProcessor.name);

  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    @InjectQueue(BOOKING_REMINDER_QUEUE) private queue: Queue,
  ) {
    super();
  }

  onModuleInit() {
    runInBackground(this.logger, 'Scheduling booking reminders', async () => {
      await this.queue.upsertJobScheduler('booking-reminder-5min', { every: 5 * MINUTE }, { name: REMIND_JOB });
    });
  }

  async process(job: Job) {
    if (job.name !== REMIND_JOB) return { ignored: true };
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

        const when = booking.scheduledAt.toLocaleString('en-RW', { timeZone: 'Africa/Kigali' });
        const service = booking.serviceRequest?.service?.name ?? booking.serviceRequest?.title ?? 'your booking';
        const data = { bookingId: booking.id, reminder: window.key, scheduledAt: booking.scheduledAt.toISOString() };

        await this.notifications.notify({
          userId: booking.client.userId,
          type: 'BOOKING_REMINDER',
          title: 'Upcoming booking reminder',
          body: `Your ${service} booking with ${booking.provider.businessName} is in about ${window.label} (${when}).`,
          data,
          eventKey: `booking:${booking.id}:${window.key}`,
          dedupeKey: `booking:${booking.id}:${window.key}`,
        });
        await this.notifications.notify({
          userId: booking.provider.userId,
          type: 'BOOKING_REMINDER',
          title: 'Upcoming booking reminder',
          body: `You have a ${service} booking in about ${window.label} (${when}).`,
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
