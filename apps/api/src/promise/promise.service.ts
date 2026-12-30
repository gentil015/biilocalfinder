import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditLogService } from '../common/services/audit-log.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { AskPromiseDto, UpdatePromiseDto } from './dto/promise.dto';
import { promiseReasons } from './promise-rules';

/** Our promise to clients: when a job goes wrong, we find someone else for free. */
@Injectable()
export class PromiseService {
  constructor(private prisma: PrismaService, private notifications: NotificationsService, private audit: AuditLogService) {}

  /** Only the client of the booking sees it; for anyone else it does not exist. */
  private async booking(bookingId: string, userId: string) {
    const booking = await this.prisma.booking.findFirst({
      where: { id: bookingId, client: { userId } },
      include: {
        provider: { select: { userId: true, businessName: true } },
        serviceRequest: { select: { preferredDate: true, title: true, service: { select: { name: true } } } },
        promise: { select: { reason: true, status: true, createdAt: true } },
      },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    return booking;
  }

  async find(bookingId: string, userId: string) {
    const booking = await this.booking(bookingId, userId);
    return { reasons: booking.promise ? [] : promiseReasons(booking), claim: booking.promise };
  }

  async ask(bookingId: string, userId: string, dto: AskPromiseDto) {
    const booking = await this.booking(bookingId, userId);
    // Pressing twice is one request.
    if (booking.promise) return { reasons: [], claim: booking.promise };
    if (!promiseReasons(booking).includes(dto.reason)) {
      throw new BadRequestException('You cannot ask for this now. Use “Report a problem” instead.');
    }
    const claim = await this.prisma.promiseClaim
      .create({ data: { bookingId, reason: dto.reason, note: dto.note || null } })
      .catch((error) => {
        if (error?.code === 'P2002') return null;
        throw error;
      });
    if (!claim) return this.find(bookingId, userId);

    const service = booking.serviceRequest.service?.name ?? booking.serviceRequest.title;
    const admins = await this.prisma.user.findMany({ where: { role: 'ADMIN', status: 'ACTIVE' }, select: { id: true } });
    await this.notifications.notifyMany([
      ...admins.map((admin) => ({
        userId: admin.id,
        type: 'PROMISE_ASKED' as const,
        title: `BII Promise: a client needs another provider`,
        body: `${service}. Open the list and call them.`,
        data: { serviceName: service },
        eventKey: `promise:${claim.id}:${admin.id}`,
        dedupeKey: `promise:${claim.id}:${admin.id}`,
      })),
      // They cancelled it themselves, so there is nothing to tell them.
      ...(dto.reason === 'CANCELLED'
        ? []
        : [
            {
              userId: booking.provider.userId,
              type: 'PROMISE_ABOUT_YOU' as const,
              title: `Your client has a problem with this job: ${service}`,
              body: 'They asked us for help. Write to them, or tell us your side.',
              data: { bookingId, serviceName: service },
              eventKey: `promise:${claim.id}:provider`,
              dedupeKey: `promise:${claim.id}:provider`,
            },
          ]),
    ]);
    return { reasons: [], claim: { reason: claim.reason, status: claim.status, createdAt: claim.createdAt } };
  }

  /** Open ones first come first served; finished ones newest first. */
  async list(done: boolean) {
    const claims = await this.prisma.promiseClaim.findMany({
      where: { status: { in: done ? ['HELPED', 'CLOSED'] : ['NEW', 'WORKING'] } },
      orderBy: { createdAt: done ? 'desc' : 'asc' },
      take: 200,
      include: {
        booking: {
          select: {
            id: true,
            status: true,
            scheduledAt: true,
            agreedPrice: true,
            currency: true,
            client: { select: { user: { select: { firstName: true, lastName: true, phone: true, email: true } } } },
            provider: { select: { id: true, businessName: true, user: { select: { phone: true, email: true } } } },
            serviceRequest: { select: { title: true, locationNote: true, preferredDate: true, service: { select: { id: true, name: true } } } },
          },
        },
      },
    });
    // Somebody named often is a provider to look at.
    const providerIds = [...new Set(claims.map((claim) => claim.booking.provider.id))];
    const all = providerIds.length
      ? await this.prisma.promiseClaim.findMany({
          where: { booking: { providerId: { in: providerIds } } },
          select: { booking: { select: { providerId: true } } },
        })
      : [];
    return claims.map((claim) => ({
      ...claim,
      timesForProvider: all.filter((other) => other.booking.providerId === claim.booking.provider.id).length,
    }));
  }

  async update(id: string, adminId: string, dto: UpdatePromiseDto) {
    const changed = await this.prisma.promiseClaim.updateMany({ where: { id }, data: { status: dto.status, adminNote: dto.adminNote } });
    if (!changed.count) throw new NotFoundException('This request is no longer here');
    if (dto.status) await this.audit.log(adminId, 'PROMISE_UPDATED', 'PromiseClaim', id, { status: dto.status });
    return { ok: true };
  }
}
