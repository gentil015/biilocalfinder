import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { visibleProvider } from '../common/visible-provider';
import { onlyCategory, withStyle } from '../portfolio/portfolio-styles';
import { PrismaService } from '../prisma/prisma.service';
import { ListIdeasDto } from './dto/list-ideas.dto';

/** The newest photos to choose from; older ones stay on the provider's page. */
const POOL = 1000;
const PAGE = 20;
const MORE = 12;

/** Offered now, in a category that takes requests. */
const OPEN_SERVICE = { isActive: true, service: { isActive: true, category: { isActive: true } } } satisfies Prisma.ServiceOfferingWhereInput;

/**
 * A photo a client can want: of finished work, by someone clients may see and
 * who still offers something we take requests for. "Before" photos and videos
 * are left out.
 */
export const isIdea = () =>
  ({
    mediaType: 'IMAGE',
    OR: [{ beforeAfterRole: null }, { beforeAfterRole: 'AFTER' }],
    portfolio: { provider: { ...visibleProvider(), services: { some: OPEN_SERVICE } } },
  }) satisfies Prisma.PortfolioImageWhereInput;

const CATEGORY = { select: { slug: true, name: true } } as const;
export const IDEA = {
  id: true,
  url: true,
  caption: true,
  beforeAfterGroup: true,
  portfolio: {
    select: {
      id: true,
      title: true,
      serviceId: true,
      service: { select: { category: CATEGORY } },
      provider: {
        select: {
          id: true,
          businessName: true,
          logoUrl: true,
          rating: true,
          reviewCount: true,
          verificationStatus: true,
          user: { select: { avatarUrl: true } },
          location: { select: { city: true } },
          services: { where: OPEN_SERVICE, select: { serviceId: true, service: { select: { category: CATEGORY } } } },
        },
      },
    },
  },
} satisfies Prisma.PortfolioImageSelect;

type Row = Prisma.PortfolioImageGetPayload<{ select: typeof IDEA }>;

/** The project's own trade, or the provider's when they have only one. */
function categoryOf({ portfolio }: Row) {
  if (portfolio.service) return portfolio.service.category;
  const { services } = portfolio.provider;
  return onlyCategory(services) ? services[0].service.category : null;
}

export function toIdea(row: Row, saved: boolean) {
  const { portfolio } = row;
  const { provider } = portfolio;
  return {
    id: row.id,
    url: row.url,
    title: row.caption || portfolio.title,
    category: categoryOf(row),
    saved,
    provider: {
      id: provider.id,
      businessName: provider.businessName,
      avatarUrl: provider.logoUrl ?? provider.user.avatarUrl,
      rating: Number(provider.rating),
      reviewCount: provider.reviewCount,
      verified: provider.verificationStatus === 'VERIFIED',
      city: provider.location?.city ?? null,
    },
  };
}

/** One photo from each provider in turn, so nobody fills the page alone. */
export function takeTurns<T>(items: T[], owner: (item: T) => string): T[] {
  const queues = new Map<string, T[]>();
  for (const item of items) {
    const queue = queues.get(owner(item));
    if (queue) queue.push(item);
    else queues.set(owner(item), [item]);
  }
  const lists = [...queues.values()];
  const result: T[] = [];
  for (let round = 0; result.length < items.length; round++) {
    for (const list of lists) if (round < list.length) result.push(list[round]);
  }
  return result;
}

@Injectable()
export class IdeasService {
  constructor(private prisma: PrismaService) {}

  async list({ category, page = 1, limit = PAGE }: ListIdeasDto, userId?: string) {
    const rows = await this.prisma.portfolioImage.findMany({
      where: isIdea(),
      select: IDEA,
      orderBy: [{ portfolio: { createdAt: 'desc' } }, { portfolioId: 'asc' }, { position: 'asc' }, { id: 'asc' }],
      take: POOL,
    });
    const categories = new Map<string, { slug: string; name: string; count: number }>();
    for (const row of rows) {
      const own = categoryOf(row);
      if (!own) continue;
      const known = categories.get(own.slug);
      if (known) known.count += 1;
      else categories.set(own.slug, { ...own, count: 1 });
    }
    const chosen = takeTurns(
      category ? rows.filter((row) => categoryOf(row)?.slug === category) : rows,
      (row) => row.portfolio.provider.id,
    );
    const shown = chosen.slice((page - 1) * limit, page * limit);
    const kept = await this.keptBy(userId, shown);
    return {
      items: shown.map((row) => toIdea(row, kept.has(row.id))),
      total: chosen.length,
      page,
      limit,
      categories: [...categories.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    };
  }

  async saved(userId: string) {
    const rows = await this.prisma.savedIdea.findMany({
      where: { userId, image: isIdea() },
      select: { image: { select: IDEA } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return rows.map(({ image }) => toIdea(image, true));
  }

  /** One photo with its job: what was done, and more by the same provider. */
  async one(id: string, userId?: string) {
    const row = await this.visible(id);
    const { provider, id: portfolioId, serviceId } = row.portfolio;
    const [project, before, more] = await Promise.all([
      this.prisma.portfolio.findUniqueOrThrow({
        where: { id: portfolioId },
        select: { description: true, details: true, link: true, service: { select: { name: true, category: CATEGORY } } },
      }),
      row.beforeAfterGroup
        ? this.prisma.portfolioImage.findFirst({
            where: { portfolioId, beforeAfterGroup: row.beforeAfterGroup, beforeAfterRole: 'BEFORE', mediaType: 'IMAGE' },
            select: { url: true },
          })
        : null,
      this.prisma.portfolioImage.findMany({
        where: { AND: [isIdea(), { id: { not: id }, portfolio: { providerId: provider.id } }] },
        select: IDEA,
        orderBy: [{ portfolio: { createdAt: 'desc' } }, { position: 'asc' }, { id: 'asc' }],
        take: 60,
      }),
    ]);
    // The rest of this job first, then other work by the same provider.
    const others = [...more].sort((a, b) => Number(b.portfolio.id === portfolioId) - Number(a.portfolio.id === portfolioId)).slice(0, MORE);
    const kept = await this.keptBy(userId, [row, ...others]);
    const offered = provider.services.map((offering) => offering.serviceId);
    const { style, details } = withStyle(project, onlyCategory(provider.services));
    return {
      ...toIdea(row, kept.has(id)),
      description: project.description,
      details,
      style,
      beforeUrl: before?.url ?? null,
      // Only a service the provider still offers, so the price request can be sent.
      serviceId: serviceId && offered.includes(serviceId) ? serviceId : offered.length === 1 ? offered[0] : null,
      more: others.map((item) => toIdea(item, kept.has(item.id))),
    };
  }

  async save(userId: string, imageId: string) {
    await this.visible(imageId);
    await this.prisma.savedIdea.upsert({
      where: { userId_imageId: { userId, imageId } },
      create: { userId, imageId },
      update: {},
    });
    return { saved: true };
  }

  async forget(userId: string, imageId: string) {
    await this.prisma.savedIdea.deleteMany({ where: { userId, imageId } });
    return { saved: false };
  }

  private async visible(id: string) {
    const row = await this.prisma.portfolioImage.findFirst({ where: { AND: [{ id }, isIdea()] }, select: IDEA });
    if (!row) throw new NotFoundException('This photo is no longer here');
    return row;
  }

  private async keptBy(userId: string | undefined, rows: { id: string }[]) {
    if (!userId || rows.length === 0) return new Set<string>();
    const kept = await this.prisma.savedIdea.findMany({
      where: { userId, imageId: { in: rows.map((row) => row.id) } },
      select: { imageId: true },
    });
    return new Set(kept.map((item) => item.imageId));
  }
}
