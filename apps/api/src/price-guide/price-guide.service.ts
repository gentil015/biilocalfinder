import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditLogService } from '../common/services/audit-log.service';
import { PrismaService } from '../prisma/prisma.service';
import { SavePriceDto } from './dto/price-guide.dto';

const CURRENCY = 'RWF';

/** The lowest, middle and highest of the prices we know. */
export function spread(prices: number[]) {
  if (!prices.length) return null;
  const sorted = [...prices].sort((a, b) => a - b);
  const middle = sorted.length / 2;
  const median = sorted.length % 2 ? sorted[Math.floor(middle)] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
  return { count: sorted.length, low: sorted[0], middle: median, high: sorted[sorted.length - 1] };
}

/** What a service usually costs in Kigali. Nothing shows before an admin publishes it. */
@Injectable()
export class PriceGuideService {
  constructor(private prisma: PrismaService, private audit: AuditLogService) {}

  async published() {
    const prices = await this.prisma.servicePrice.findMany({
      where: { published: true, service: { isActive: true, category: { isActive: true } } },
      include: { service: { select: { name: true, category: { select: { slug: true, name: true } } } } },
      orderBy: { service: { name: 'asc' } },
    });
    return prices.map(({ service, published, ...price }) => ({ ...price, currency: CURRENCY, name: service.name, category: service.category }));
  }

  /** Every service, with the prices people really use here, to help an admin decide. */
  async forAdmin() {
    const [services, offers, jobs] = await Promise.all([
      this.prisma.service.findMany({
        where: { isActive: true, category: { isActive: true } },
        select: { id: true, name: true, category: { select: { name: true, slug: true } }, price: true },
        orderBy: [{ category: { name: 'asc' } }, { name: 'asc' }],
      }),
      this.prisma.serviceOffering.findMany({
        where: { isActive: true, currency: CURRENCY, basePrice: { gt: 0 } },
        select: { serviceId: true, basePrice: true },
        take: 5000,
      }),
      this.prisma.booking.findMany({
        where: { status: 'COMPLETED', currency: CURRENCY, agreedPrice: { gt: 0 } },
        select: { agreedPrice: true, serviceRequest: { select: { serviceId: true } } },
        orderBy: { completedAt: 'desc' },
        take: 5000,
      }),
    ]);
    const group = (rows: { serviceId: string; price: number }[]) => {
      const found = new Map<string, number[]>();
      for (const row of rows) found.set(row.serviceId, [...(found.get(row.serviceId) ?? []), row.price]);
      return found;
    };
    const asked = group(offers.map((offer) => ({ serviceId: offer.serviceId, price: Number(offer.basePrice) })));
    const paid = group(jobs.map((job) => ({ serviceId: job.serviceRequest.serviceId, price: Number(job.agreedPrice) })));
    return services.map((service) => ({
      ...service,
      asked: spread(asked.get(service.id) ?? []),
      agreed: spread(paid.get(service.id) ?? []),
    }));
  }

  async save(serviceId: string, adminId: string, dto: SavePriceDto) {
    if (dto.low > dto.high) throw new BadRequestException('The highest price must be more than the lowest.');
    if (!(await this.prisma.service.count({ where: { id: serviceId } }))) throw new NotFoundException('Service not found');
    const { unit, low, high, withoutParts, published } = dto;
    const data = { unit, low, high, withoutParts, published, checkedAt: new Date() };
    const price = await this.prisma.servicePrice.upsert({ where: { serviceId }, create: { serviceId, ...data }, update: data });
    await this.audit.log(adminId, 'PRICE_GUIDE_SAVED', 'Service', serviceId, { unit, low, high, published });
    return price;
  }

  async remove(serviceId: string, adminId: string) {
    const { count } = await this.prisma.servicePrice.deleteMany({ where: { serviceId } });
    if (count) await this.audit.log(adminId, 'PRICE_GUIDE_REMOVED', 'Service', serviceId);
    return { ok: true };
  }
}
