import { Injectable, NotFoundException } from '@nestjs/common';
import { normalizePhone } from '../common/phone';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { FindSomeoneDto, UpdateFindSomeoneDto } from './dto/find-someone.dto';

/** A page that opens the business. The admin list turns it into a button. */
const googleLink = (placeId: string) => `https://www.google.com/maps/search/?api=1&query=Google&query_place_id=${placeId}`;

const DAY = 24 * 60 * 60 * 1000;

/** Someone found nobody and left a number. An admin looks for a person by hand. */
@Injectable()
export class FindSomeoneService {
  constructor(private prisma: PrismaService, private notifications: NotificationsService) {}

  async ask(dto: FindSomeoneDto, userId?: string) {
    if (dto.website) return { ok: true };
    const phone = normalizePhone(dto.phone, 'RW')!;
    // Pressing twice, or asking again on another page, is one job for us.
    const same = await this.prisma.findSomeoneRequest.findFirst({
      where: { phone, need: { equals: dto.need, mode: 'insensitive' }, status: { in: ['NEW', 'LOOKING'] }, createdAt: { gte: new Date(Date.now() - DAY) } },
      select: { id: true, note: true },
    });
    const link = dto.googlePlaceId && googleLink(dto.googlePlaceId);
    if (same) {
      // The same job, but one more business they want us to call.
      if (link && !same.note?.includes(link)) {
        await this.prisma.findSomeoneRequest.update({ where: { id: same.id }, data: { note: [same.note, link].filter(Boolean).join('\n') } });
      }
      return { ok: true };
    }

    const { id } = await this.prisma.findSomeoneRequest.create({
      data: { need: dto.need, place: dto.place, phone, name: dto.name || null, note: link || null, sessionId: dto.sessionId, userId },
      select: { id: true },
    });
    const admins = await this.prisma.user.findMany({ where: { role: 'ADMIN', status: 'ACTIVE' }, select: { id: true } });
    // The number stays in the list: alerts also show on locked phones and in email.
    await this.notifications.notifyMany(
      admins.map((admin) => ({
        userId: admin.id,
        type: 'FIND_SOMEONE_ASKED' as const,
        title: `Someone needs help: ${dto.need.slice(0, 80)}`,
        body: `They are in ${dto.place} and found nobody. Find a person and call them.`,
        data: { need: dto.need.slice(0, 80), place: dto.place },
        eventKey: `find-someone:${id}:${admin.id}`,
        dedupeKey: `find-someone:${id}:${admin.id}`,
      })),
    );
    return { ok: true };
  }

  /** Open ones first come first served; finished ones newest first. */
  list(done: boolean) {
    return this.prisma.findSomeoneRequest.findMany({
      where: { status: { in: done ? ['FOUND', 'CLOSED'] : ['NEW', 'LOOKING'] } },
      orderBy: { createdAt: done ? 'desc' : 'asc' },
      select: { id: true, need: true, place: true, name: true, phone: true, status: true, note: true, createdAt: true },
      take: 200,
    });
  }

  async update(id: string, dto: UpdateFindSomeoneDto) {
    const changed = await this.prisma.findSomeoneRequest.updateMany({ where: { id }, data: { status: dto.status, note: dto.note } });
    if (!changed.count) throw new NotFoundException('This request is no longer here');
    return { ok: true };
  }

  async remove(id: string) {
    await this.prisma.findSomeoneRequest.deleteMany({ where: { id } });
    return { ok: true };
  }
}
