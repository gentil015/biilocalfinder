import { Injectable, Logger } from '@nestjs/common';
import { keepAwake } from '../common/utils/background';
import { PrismaService } from '../prisma/prisma.service';

const DAY = 24 * 60 * 60_000;
const DAYS = 30;

/** Numbers about AI assistants, for the admin page. */
@Injectable()
export class McpUsageService {
  private readonly logger = new Logger(McpUsageService.name);

  constructor(private prisma: PrismaService) {}

  /** Does not hold up the answer. A lost count is no reason to fail one. */
  count(tool: string, outcome: 'calls' | 'refused' | 'failed', now = new Date()) {
    const day = new Date(now.toISOString().slice(0, 10));
    // A refused or failed call is a call too.
    const one = { calls: 1, ...(outcome === 'calls' ? {} : { [outcome]: 1 }) };
    const more = Object.fromEntries(Object.keys(one).map((key) => [key, { increment: 1 }]));
    keepAwake(
      this.prisma.assistantUsage
        .upsert({ where: { day_tool: { day, tool } }, create: { day, tool, ...one }, update: more })
        .catch((error) => this.logger.warn(`Could not count ${tool}: ${(error as Error).message}`)),
    );
  }

  async overview() {
    const since = new Date(Date.now() - DAYS * DAY);
    const acted = (action: string) => this.prisma.auditLog.findMany({ where: { action, createdAt: { gte: since } }, select: { entityId: true } });
    const [connected, sent, cancelled, tools, latest] = await Promise.all([
      this.prisma.assistantConnection.groupBy({ by: ['name'], where: { endedAt: null }, _count: { _all: true } }),
      acted('assistant.sent_request'),
      acted('assistant.cancelled'),
      this.prisma.assistantUsage.groupBy({ by: ['tool'], where: { day: { gte: since } }, _sum: { calls: true, refused: true, failed: true } }),
      this.prisma.assistantConnection.findMany({
        where: { endedAt: null },
        select: { id: true, name: true, scopes: true, createdAt: true, lastUsedAt: true, user: { select: { id: true, firstName: true, lastName: true } } },
        orderBy: { lastUsedAt: { sort: 'desc', nulls: 'last' } },
        take: 50,
      }),
    ]);
    const requestIds = sent.flatMap(({ entityId }) => entityId ?? []);
    return {
      days: DAYS,
      connected: connected.map(({ name, _count }) => ({ name, customers: _count._all })),
      requests: sent.length,
      bookings: requestIds.length ? await this.prisma.booking.count({ where: { serviceRequestId: { in: requestIds } } }) : 0,
      cancelled: cancelled.length,
      tools: tools
        .map(({ tool, _sum }) => ({ tool, calls: _sum.calls ?? 0, refused: _sum.refused ?? 0, failed: _sum.failed ?? 0 }))
        .sort((a, b) => b.calls - a.calls),
      latest,
    };
  }
}
