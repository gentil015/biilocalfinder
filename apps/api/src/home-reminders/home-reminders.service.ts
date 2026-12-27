import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ScheduledTasksService } from '../common/services/scheduled-tasks.service';
import { visibleProvider } from '../common/visible-provider';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateHomeReminderDto } from './dto/home-reminder.dto';

const MOST_REMINDERS = 30;
const AT_A_TIME = 200;

const REMINDER = {
  id: true,
  title: true,
  everyMonths: true,
  nextAt: true,
  serviceId: true,
  provider: { select: { id: true, businessName: true } },
} satisfies Prisma.HomeReminderSelect;

/** The same day some months later; 31 January plus one month is 28 February. */
export function monthsLater(from: Date, months: number): Date {
  const day = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + months, 1));
  const last = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 0)).getUTCDate();
  day.setUTCDate(Math.min(from.getUTCDate(), last));
  return day;
}

/** Small jobs that come back, such as cleaning the water tank. */
@Injectable()
export class HomeRemindersService implements OnModuleInit {
  private readonly logger = new Logger(HomeRemindersService.name);

  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    private tasks: ScheduledTasksService,
  ) {}

  onModuleInit() {
    // 9 in the morning in Kigali.
    this.tasks.register('home-reminders', { dailyAtUtc: '07:00' }, () => this.sendDue());
  }

  async list(userId: string) {
    const reminders = await this.prisma.homeReminder.findMany({
      where: { userId },
      select: REMINDER,
      orderBy: [{ nextAt: 'asc' }, { createdAt: 'asc' }],
    });
    return reminders.map((reminder) => ({ ...reminder, nextAt: reminder.nextAt.toISOString().slice(0, 10) }));
  }

  async create(userId: string, { title, everyMonths, bookingId }: CreateHomeReminderDto) {
    if ((await this.prisma.homeReminder.count({ where: { userId } })) >= MOST_REMINDERS) {
      throw new BadRequestException(`You can have ${MOST_REMINDERS} reminders. Delete one first.`);
    }
    const job = bookingId
      ? await this.prisma.booking.findFirst({
          where: { id: bookingId, client: { userId } },
          select: { providerId: true, completedAt: true, serviceRequest: { select: { serviceId: true } } },
        })
      : null;
    if (bookingId && !job) throw new NotFoundException('Booking not found');
    // Counted from the day the job was done, but never in the past.
    const today = new Date();
    const fromJob = monthsLater(job?.completedAt ?? today, everyMonths);
    const { id } = await this.prisma.homeReminder.create({
      data: {
        userId,
        title,
        everyMonths,
        nextAt: fromJob > today ? fromJob : monthsLater(today, everyMonths),
        providerId: job?.providerId,
        serviceId: job?.serviceRequest.serviceId,
      },
      select: { id: true },
    });
    return { id };
  }

  async update(userId: string, id: string, everyMonths: number) {
    const changed = await this.prisma.homeReminder.updateMany({
      where: { id, userId },
      data: { everyMonths, nextAt: monthsLater(new Date(), everyMonths) },
    });
    if (!changed.count) throw new NotFoundException('Reminder not found');
    return { success: true };
  }

  async remove(userId: string, id: string) {
    await this.prisma.homeReminder.deleteMany({ where: { id, userId } });
    return { success: true };
  }

  async sendDue(now = new Date()) {
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const due = await this.prisma.homeReminder.findMany({
      where: { nextAt: { lte: today }, user: { status: 'ACTIVE' } },
      select: { id: true, userId: true, title: true, everyMonths: true, nextAt: true, providerId: true, serviceId: true },
      orderBy: { nextAt: 'asc' },
      take: AT_A_TIME,
    });
    const providers = await this.prisma.provider.findMany({
      where: { ...visibleProvider(), id: { in: due.flatMap(({ providerId }) => providerId ?? []) } },
      select: { id: true },
    });
    const here = new Set(providers.map(({ id }) => id));
    let sent = 0;
    for (const reminder of due) {
      // First the next date, so two copies of the API never send the same one.
      const claimed = await this.prisma.homeReminder.updateMany({
        where: { id: reminder.id, nextAt: reminder.nextAt },
        data: { nextAt: monthsLater(today, reminder.everyMonths) },
      });
      if (!claimed.count) continue;
      const providerId = reminder.providerId && here.has(reminder.providerId) ? reminder.providerId : undefined;
      const eventKey = `home-reminder:${reminder.id}:${reminder.nextAt.toISOString().slice(0, 10)}`;
      await this.notifications.notify({
        userId: reminder.userId,
        type: 'HOME_REMINDER',
        title: reminder.title,
        body: 'You asked us to remind you. Find someone to do it.',
        data: { reminderTitle: reminder.title, providerId, serviceId: reminder.serviceId ?? undefined },
        eventKey,
        dedupeKey: eventKey,
      });
      sent++;
    }
    if (sent) this.logger.log(`Sent ${sent} home reminders`);
    return sent;
  }
}
