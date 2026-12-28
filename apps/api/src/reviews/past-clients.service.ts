import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomBytes } from 'crypto';
import { normalizePhone } from '../common/phone';
import { AuditLogService } from '../common/services/audit-log.service';
import { emailWebBaseUrl } from '../common/utils/email-web-url';
import { visibleProvider } from '../common/visible-provider';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderContextService } from '../providers/provider-context.service';
import { DecidePastClientDto, PastClientWordsDto } from './dto/past-client.dto';
import { reviewerDisplayName } from './review-integrity';

/** Per provider, with the refused ones. More would only be a way to fill a page. */
export const MAX_PAST_CLIENTS = 20;

const publicName = (name: string) => {
  const [first, ...rest] = name.trim().split(/\s+/);
  return reviewerDisplayName(first, rest.at(-1));
};

/**
 * A new provider has no reviews here. They can send a link to people who hired
 * them before. We read each answer before it shows, and it never changes the
 * rating: that comes only from jobs done on the platform.
 */
@Injectable()
export class PastClientsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    private auditLog: AuditLogService,
    private providerContext: ProviderContextService,
  ) {}

  async mine(userId: string) {
    const provider = await this.providerContext.resolveForUser(userId);
    const rows = await this.prisma.pastClient.findMany({
      where: { providerId: provider.id },
      orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, status: true, token: true, work: true, comment: true, createdAt: true },
    });
    return {
      left: Math.max(0, MAX_PAST_CLIENTS - rows.length),
      items: rows.map(({ token, ...row }) => ({
        ...row,
        link: row.status === 'INVITED' ? `${emailWebBaseUrl()}/past-client/${token}` : null,
      })),
    };
  }

  async invite(userId: string, name: string) {
    const provider = await this.providerContext.resolveForUser(userId);
    if ((await this.prisma.pastClient.count({ where: { providerId: provider.id } })) >= MAX_PAST_CLIENTS) {
      throw new BadRequestException(`You can invite ${MAX_PAST_CLIENTS} past clients at most.`);
    }
    const token = randomBytes(16).toString('hex');
    const { id } = await this.prisma.pastClient.create({ data: { providerId: provider.id, name, token }, select: { id: true } });
    return { id, link: `${emailWebBaseUrl()}/past-client/${token}` };
  }

  /** Only a link nobody used yet: words that came in are for us to decide. */
  async cancel(userId: string, id: string) {
    const provider = await this.providerContext.resolveForUser(userId);
    await this.prisma.pastClient.deleteMany({ where: { id, providerId: provider.id, status: 'INVITED' } });
    return { ok: true };
  }

  private async byToken(token: string) {
    const row = await this.prisma.pastClient.findUnique({
      where: { token },
      select: {
        id: true,
        name: true,
        status: true,
        provider: { select: { id: true, businessName: true, phone: true, user: { select: { phone: true, status: true } } } },
      },
    });
    if (!row || ['SUSPENDED', 'DEACTIVATED'].includes(row.provider.user.status)) throw new NotFoundException('This link does not work.');
    return row;
  }

  async open(token: string) {
    const row = await this.byToken(token);
    const done = row.status !== 'INVITED';
    return { providerName: row.provider.businessName, name: done ? null : row.name, done };
  }

  async write(token: string, dto: PastClientWordsDto) {
    const row = await this.byToken(token);
    const phone = normalizePhone(dto.phone, 'RW')!;
    const own = [row.provider.phone, row.provider.user.phone].filter(Boolean).map((value) => value!.replace(/\D/g, '').slice(-9));
    if (own.includes(phone.slice(-9))) {
      throw new BadRequestException('This is the phone number of the provider. Write your own number.');
    }
    let saved: { count: number };
    try {
      saved = await this.prisma.pastClient.updateMany({
        where: { id: row.id, status: 'INVITED' },
        data: { name: dto.name, phone, work: dto.work, comment: dto.comment, status: 'WAITING', wroteAt: new Date() },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new BadRequestException('Someone with this phone number already wrote about this provider.');
      }
      throw err;
    }
    if (!saved.count) throw new BadRequestException('This link was already used.');

    const admins = await this.prisma.user.findMany({ where: { role: 'ADMIN', status: 'ACTIVE' }, select: { id: true } });
    await this.notifications.notifyMany(
      admins.map((admin) => ({
        userId: admin.id,
        type: 'PAST_CLIENT_WROTE' as const,
        title: `A past client wrote about ${row.provider.businessName}`,
        body: 'Check it. It shows on the page only after you say yes.',
        data: { providerName: row.provider.businessName },
        dedupeKey: `past-client:${row.id}:${admin.id}`,
      })),
    );
    return { ok: true };
  }

  async shown(providerId: string) {
    const rows = await this.prisma.pastClient.findMany({
      where: { providerId, status: 'SHOWN', provider: visibleProvider() },
      orderBy: { wroteAt: 'desc' },
      select: { id: true, name: true, work: true, comment: true, wroteAt: true },
    });
    return rows.map((row) => ({ ...row, name: publicName(row.name) }));
  }

  /** Waiting: oldest first. Decided: newest first. */
  adminList(decided: boolean) {
    return this.prisma.pastClient.findMany({
      where: { status: { in: decided ? ['SHOWN', 'REFUSED'] : ['WAITING'] } },
      orderBy: decided ? { decidedAt: 'desc' } : { wroteAt: 'asc' },
      take: 100,
      select: {
        id: true, name: true, phone: true, work: true, comment: true, status: true, wroteAt: true,
        provider: { select: { id: true, userId: true, businessName: true } },
      },
    });
  }

  async decide(adminId: string, id: string, { status }: DecidePastClientDto) {
    const row = await this.prisma.pastClient.findUnique({
      where: { id },
      select: { name: true, status: true, provider: { select: { id: true, userId: true } } },
    });
    if (!row || row.status === 'INVITED') throw new NotFoundException('This is no longer here');
    // Refusing removes the number, so a refused one cannot come back.
    const changed = await this.prisma.pastClient.updateMany({
      where: { id, status: { in: status === 'SHOWN' ? ['WAITING'] : ['WAITING', 'SHOWN'] } },
      data: { status, decidedAt: new Date(), ...(status === 'REFUSED' ? { phone: null } : {}) },
    });
    if (!changed.count) return { ok: true };
    await this.auditLog.log(adminId, `PAST_CLIENT_${status}`, 'PastClient', id, { providerId: row.provider.id });
    if (status === 'SHOWN') {
      const clientName = publicName(row.name);
      await this.notifications.notify({
        userId: row.provider.userId,
        type: 'PAST_CLIENT_SHOWN',
        title: `${clientName} wrote about your work`,
        body: 'Everyone can now read it on your page.',
        data: { providerId: row.provider.id, clientName },
        dedupeKey: `past-client-shown:${id}`,
      });
    }
    return { ok: true };
  }
}
