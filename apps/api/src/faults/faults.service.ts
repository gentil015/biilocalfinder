import { Injectable, Logger } from '@nestjs/common';
import { FaultSource } from '@prisma/client';
import { createHash } from 'crypto';
import { keepAwake } from '../common/utils/background';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';

const HOUR = 60 * 60 * 1000;
/** Anyone can send a fault, so the list cannot grow without end. */
const MAX_OPEN = 500;
/** One strange phone is not news; the same fault three times is. */
const TELL_AFTER = 3;

export interface FaultInput {
  source: FaultSource;
  message: string;
  page?: string;
  stack?: string;
  device?: string;
}

/** Takes out what can point to a person: emails, numbers, ids and link details. */
export const withoutPersonalData = (text: string) =>
  text
    .replace(/[^\s@"'<>()/:]+@[^\s@"'<>()/:]+\.[^\s@"'<>()/:]+/g, '[email]')
    .replace(/(https?:\/\/[^\s?#"')]+)[?#][^\s"')]*/g, '$1')
    .replace(/\b[0-9a-f]{8}-[0-9a-f-]{27}\b/gi, ':id')
    .replace(/\b(?=[a-f]*\d)[0-9a-f]{20,}\b/gi, ':id')
    .replace(/\+?\d[\d ().-]{6,}\d/g, '[number]');

/** What breaks on the website, in the app and on the server, for the admins. */
@Injectable()
export class FaultsService {
  private readonly logger = new Logger(FaultsService.name);

  constructor(private prisma: PrismaService, private notifications: NotificationsService) {}

  /** For the error handler: never slows the answer and never fails itself. */
  recordLater(input: FaultInput) {
    keepAwake(
      this.record(input).catch((error: unknown) => this.logger.warn(`Could not keep a fault: ${(error as Error)?.message}`)),
    );
  }

  async record(input: FaultInput, now = new Date()) {
    const message = withoutPersonalData(input.message).slice(0, 300);
    const page = input.page ? withoutPersonalData(input.page.split(/[?#]/)[0]).slice(0, 200) : null;
    const id = createHash('sha256').update(`${input.source}|${message}`).digest('hex').slice(0, 32);
    const latest = { page, stack: input.stack ? withoutPersonalData(input.stack).slice(0, 4000) : null, device: input.device ?? null, lastAt: now };

    const known = await this.prisma.fault.findUnique({ where: { id }, select: { fixedAt: true } });
    if (!known && (await this.prisma.fault.count()) >= MAX_OPEN) return { ok: true };
    // It came back after we thought it was fixed: count and tell from the start.
    const again = known?.fixedAt ? { count: 1, firstAt: now, fixedAt: null, toldAt: null } : { count: { increment: 1 } };
    const fault = await this.prisma.fault.upsert({
      where: { id },
      create: { id, source: input.source, message, firstAt: now, ...latest },
      update: { ...latest, ...again },
    });
    if (!fault.toldAt && (fault.source === 'API' || fault.count >= TELL_AFTER)) await this.tell(fault.id, message, now);
    return { ok: true };
  }

  /** At most one message an hour: many faults at once usually have one cause. */
  private async tell(id: string, message: string, now: Date) {
    if (await this.prisma.fault.findFirst({ where: { toldAt: { gt: new Date(now.getTime() - HOUR) } }, select: { id: true } })) return;
    const { count } = await this.prisma.fault.updateMany({ where: { id, toldAt: null }, data: { toldAt: now } });
    if (!count) return;
    const admins = await this.prisma.user.findMany({ where: { role: 'ADMIN', status: 'ACTIVE' }, select: { id: true } });
    const fault = message.slice(0, 80);
    await this.notifications.notifyMany(
      admins.map((admin) => ({
        userId: admin.id,
        type: 'APP_FAULT' as const,
        title: `Something is broken: ${fault}`,
        body: 'Open the list of faults to see where it happens.',
        data: { fault },
        dedupeKey: `fault:${id}:${now.getTime()}:${admin.id}`,
      })),
    );
  }

  list(fixed: boolean) {
    return this.prisma.fault.findMany({
      where: { fixedAt: fixed ? { not: null } : null },
      orderBy: { lastAt: 'desc' },
      take: 100,
    });
  }

  async setFixed(id: string, fixed: boolean) {
    await this.prisma.fault.updateMany({ where: { id }, data: { fixedAt: fixed ? new Date() : null } });
    return { ok: true };
  }
}
