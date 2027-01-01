import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { slugify } from '../common/utils/slugify';
import { CreateServiceDto } from './dto/create-service.dto';
import { SearchServicesDto } from './dto/search-services.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import { ALLOWED_CATEGORY_SLUGS } from '../categories/allowed-categories';
import { GENERAL_SERVICE } from '../common/general-service';
import { nameCloseness } from '../common/utils/service-retrieval';
import { jobsIn } from '../search/job-words';

const SERVICE_CATEGORY_INCLUDE = {
  include: { parent: { select: { id: true, name: true, slug: true } } },
} as const;

@Injectable()
export class ServicesService {
  constructor(private prisma: PrismaService) {}

  private readonly allowedCategoryWhere = { isActive: true, slug: { in: [...ALLOWED_CATEGORY_SLUGS] } };

  findAll(categoryId?: string) {
    return this.prisma.service.findMany({
      where: {
        isActive: true,
        category: this.allowedCategoryWhere,
        ...(categoryId ? { categoryId } : {}),
      },
      include: { category: true },
      orderBy: { name: 'asc' },
    });
  }

  async search(dto: SearchServicesDto) {
    const q = dto.q?.trim();
    const limit = dto.limit ?? 12;
    const where: Prisma.ServiceWhereInput = {
      isActive: true,
      category: this.allowedCategoryWhere,
      ...(dto.categoryId ? { categoryId: dto.categoryId } : {}),
    };
    if (q) {
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { category: { name: { contains: q, mode: 'insensitive' } } },
        // "plumber" and "umufotozi" name no service, but everyone knows what they mean.
        ...(jobsIn(q)?.categories.map((slug) => ({ category: { slug } })) ?? []),
      ];
    }

    const [services, total] = await Promise.all([
      this.prisma.service.findMany({
        where,
        include: { category: SERVICE_CATEGORY_INCLUDE },
        orderBy: { name: 'asc' },
        take: q ? Math.min(limit * 4, 120) : limit,
      }),
      this.prisma.service.count({ where }),
    ]);
    const { countBy, priceBy } = await this.summarize(services.map((service) => service.id));
    const enriched = services.map((service) => ({
      ...service,
      providerCount: countBy.get(service.id) ?? 0,
      startingPrice: priceBy.get(service.id)?.price ?? null,
      currency: priceBy.get(service.id)?.currency ?? null,
    }));

    if (!q) {
      const items = enriched
        .sort((a, b) => b.providerCount - a.providerCount || a.name.localeCompare(b.name))
        .slice(0, limit);
      return { items, total };
    }

    const lowered = q.toLowerCase();
    // The surest category first: "web designer" means web design before software.
    const jobs = jobsIn(q)?.categories ?? [];
    const score = (item: (typeof enriched)[number]) => {
      const name = item.name.toLowerCase();
      if (name === lowered) return 0;
      if (name.startsWith(lowered)) return 1;
      if (name.includes(lowered)) return 2;
      if ((item.category?.name.toLowerCase() ?? '').includes(lowered)) return 3;
      const job = jobs.indexOf(item.category?.slug ?? '');
      return job < 0 ? 5 : 4 + job / 10;
    };

    // "gato" means catering, and cakes before buffets.
    const close = nameCloseness(q);
    const items = enriched
      .sort((a, b) => score(a) - score(b) || close(b.name) - close(a.name) || b.providerCount - a.providerCount || a.name.localeCompare(b.name))
      .slice(0, limit);
    return { items, total };
  }

  async findOne(id: string) {
    const service = await this.prisma.service.findUnique({
      where: { id },
      include: { category: SERVICE_CATEGORY_INCLUDE },
    });
    if (!service || !service.category?.isActive || !ALLOWED_CATEGORY_SLUGS.has(service.category.slug)) {
      throw new NotFoundException('Service not found');
    }
    const { countBy, priceBy } = await this.summarize([service.id]);
    return {
      ...service,
      providerCount: countBy.get(service.id) ?? 0,
      startingPrice: priceBy.get(service.id)?.price ?? null,
      currency: priceBy.get(service.id)?.currency ?? null,
    };
  }

  private async summarize(serviceIds: string[]) {
    const countBy = new Map<string, number>();
    const priceBy = new Map<string, { price: number; currency: string; offers: number }>();
    if (serviceIds.length === 0) return { countBy, priceBy };

    const [counts, prices] = await Promise.all([
      // The same people the provider search finds for it, each counted once.
      this.prisma.$queryRaw<{ id: string; providers: number }[]>`
        SELECT wanted.id, COUNT(DISTINCT so."providerId")::int AS providers
        FROM services wanted
        JOIN services s ON s.id = wanted.id OR (s."categoryId" = wanted."categoryId" AND ${GENERAL_SERVICE} IN (s.slug, wanted.slug))
        JOIN service_offerings so ON so."serviceId" = s.id AND so."isActive" = true
        WHERE wanted.id IN (${Prisma.join(serviceIds)})
        GROUP BY wanted.id`,
      this.prisma.serviceOffering.groupBy({
        by: ['serviceId', 'currency'],
        where: { serviceId: { in: serviceIds }, isActive: true, basePrice: { not: null } },
        _min: { basePrice: true },
        _count: { _all: true },
      }),
    ]);

    for (const row of counts) countBy.set(row.id, row.providers);
    for (const row of prices) {
      const value = row._min.basePrice;
      if (value === null) continue;
      const price = Number(value);
      const offers = row._count._all;
      const current = priceBy.get(row.serviceId);
      // Compare within a currency instead of across currencies: show the price
      // in the currency most providers offer, then the lowest amount in it.
      if (!current || offers > current.offers || (offers === current.offers && price < current.price)) {
        priceBy.set(row.serviceId, { price, currency: row.currency, offers });
      }
    }
    return { countBy, priceBy };
  }

  async create(dto: CreateServiceDto) {
    const category = await this.prisma.serviceCategory.findUnique({ where: { id: dto.categoryId } });
    if (!category || !category.isActive || !ALLOWED_CATEGORY_SLUGS.has(category.slug)) {
      throw new BadRequestException('Category not found');
    }
    // Services may only be attached to the supported leaf categories.
    if (!category.parentId) {
      throw new BadRequestException('Choose a specific category (cleaning, plumbing, electrical, painting, or events)');
    }

    const slug = slugify(dto.name);
    const existing = await this.prisma.service.findUnique({
      where: { categoryId_slug: { categoryId: dto.categoryId, slug } },
    });
    if (existing) throw new BadRequestException('A service with this name already exists in that category');

    return this.prisma.service.create({
      data: { categoryId: dto.categoryId, name: dto.name, slug, description: dto.description },
    });
  }

  async update(id: string, dto: UpdateServiceDto) {
    await this.findOne(id);
    return this.prisma.service.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
        isActive: dto.isActive,
        ...(dto.categoryId ? { categoryId: dto.categoryId } : {}),
      },
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.service.update({ where: { id }, data: { isActive: false } });
  }
}
