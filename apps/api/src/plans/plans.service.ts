import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { visibleProvider } from '../common/visible-provider';
import { PrismaService } from '../prisma/prisma.service';
import { AddItemDto, CreatePlanDto, PlanDetailsDto, UpdateItemDto } from './dto/plan.dto';
import { EVENT_KINDS, THINGS, Thing, bestService } from './event-kinds';

const MOST_PLANS = 20;
const MOST_ITEMS = 40;

const PLAN = {
  id: true,
  kind: true,
  date: true,
  guests: true,
  place: true,
  items: {
    orderBy: [{ position: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      key: true,
      name: true,
      done: true,
      serviceRequest: {
        select: {
          id: true,
          status: true,
          _count: { select: { quotes: { where: { status: 'PENDING' } } } },
          booking: {
            select: { id: true, status: true, agreedPrice: true, currency: true, provider: { select: { businessName: true } } },
          },
        },
      },
    },
  },
} satisfies Prisma.EventPlanSelect;
type Plan = Prisma.EventPlanGetPayload<{ select: typeof PLAN }>;
type Item = Plan['items'][number];
type Category = { id: string; slug: string; name: string; providers: number; service: { id: string; name: string } | null };

/** Where one thing stands: the request and booking say it, so nobody has to tick it. */
function progress({ done, serviceRequest: request }: Item) {
  const booking = request?.booking && request.booking.status !== 'CANCELLED' ? request.booking : null;
  if (booking) {
    return {
      state: 'booked' as const,
      bookingId: booking.id,
      providerName: booking.provider.businessName,
      price: Number(booking.agreedPrice),
      currency: booking.currency,
    };
  }
  if (done) return { state: 'done' as const };
  if (!request || request.booking || ['CANCELLED', 'EXPIRED'].includes(request.status)) return { state: 'open' as const };
  const prices = request._count.quotes;
  return { state: prices ? ('prices' as const) : ('asked' as const), requestId: request.id, prices };
}

@Injectable()
export class PlansService {
  constructor(private prisma: PrismaService) {}

  async list(userId: string) {
    const plans = await this.prisma.eventPlan.findMany({ where: { userId }, select: PLAN, orderBy: { createdAt: 'desc' } });
    return plans.map((plan) => {
      const { items, ...details } = this.present(plan);
      return { ...details, total: items.length, ready: items.filter(({ state }) => state === 'booked' || state === 'done').length };
    });
  }

  async create(userId: string, { kind, ...details }: CreatePlanDto) {
    if ((await this.prisma.eventPlan.count({ where: { userId } })) >= MOST_PLANS) {
      throw new BadRequestException(`You can have ${MOST_PLANS} plans. Delete one first.`);
    }
    const { id } = await this.prisma.eventPlan.create({
      data: {
        userId,
        kind,
        ...this.details(details),
        items: { create: EVENT_KINDS[kind].map((key, position) => ({ key, position })) },
      },
      select: { id: true },
    });
    return this.one(userId, id);
  }

  async one(userId: string, id: string) {
    const plan = await this.prisma.eventPlan.findFirst({ where: { id, userId }, select: PLAN });
    if (!plan) throw new NotFoundException('Plan not found');
    const shown = this.present(plan);
    const categories = await this.categories(plan.kind, plan.items.flatMap(({ key }) => (key ? [key] : [])));
    return {
      ...shown,
      items: shown.items.map((item) => ({ ...item, category: (item.key && categories.get(item.key)) || null })),
      // What can still be added from our list.
      more: Object.keys(THINGS).filter((key) => !plan.items.some((item) => item.key === key)),
    };
  }

  async update(userId: string, id: string, dto: PlanDetailsDto) {
    await this.own(userId, id);
    await this.prisma.eventPlan.update({ where: { id }, data: this.details(dto) });
    return this.one(userId, id);
  }

  async remove(userId: string, id: string) {
    await this.own(userId, id);
    await this.prisma.eventPlan.delete({ where: { id } });
    return { success: true };
  }

  async addItem(userId: string, id: string, { key, name }: AddItemDto) {
    if (!key === !name) throw new BadRequestException('Choose something from the list or write your own');
    const { items } = await this.own(userId, id);
    if (items.length >= MOST_ITEMS) throw new BadRequestException(`A plan can have ${MOST_ITEMS} things`);
    if (!key || !items.some((item) => item.key === key)) {
      const position = Math.max(-1, ...items.map((item) => item.position)) + 1;
      await this.prisma.eventPlanItem.create({ data: { planId: id, key, name, position } });
    }
    return this.one(userId, id);
  }

  async updateItem(userId: string, itemId: string, { done, requestId }: UpdateItemDto) {
    const planId = await this.ownItem(userId, itemId);
    if (requestId) {
      const mine = await this.prisma.serviceRequest.count({ where: { id: requestId, client: { userId } } });
      if (!mine) throw new NotFoundException('Request not found');
    }
    // Asking someone means it is not arranged yet.
    await this.prisma.eventPlanItem.update({
      where: { id: itemId },
      data: { done: requestId ? false : done, serviceRequestId: requestId },
    });
    return this.one(userId, planId);
  }

  async removeItem(userId: string, itemId: string) {
    const planId = await this.ownItem(userId, itemId);
    await this.prisma.eventPlanItem.delete({ where: { id: itemId } });
    return this.one(userId, planId);
  }

  private present({ items, date, ...plan }: Plan) {
    const shown = items.map((item) => ({ id: item.id, key: item.key, name: item.name, ...progress(item) }));
    // Adding different currencies would give a wrong sum.
    const agreed = new Map<string, number>();
    for (const item of shown) if (item.state === 'booked') agreed.set(item.currency, (agreed.get(item.currency) ?? 0) + item.price);
    return {
      ...plan,
      date: date?.toISOString().slice(0, 10) ?? null,
      agreed: [...agreed].map(([currency, amount]) => ({ currency, amount })),
      items: shown,
    };
  }

  private details({ date, guests, place }: PlanDetailsDto) {
    // Undefined keeps the day; null or an empty text clears it.
    const day = date ? new Date(`${date}T00:00:00Z`) : date === undefined ? undefined : null;
    if (day && (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== date)) throw new BadRequestException('This day does not exist');
    return { date: day, guests, place: place === '' ? null : place };
  }

  /** For each thing: how many people can do it now, and what to ask them for. */
  private async categories(kind: string, keys: string[]) {
    const slugs = [...new Set(keys.map((key) => THINGS[key as Thing]).filter((slug): slug is NonNullable<typeof slug> => Boolean(slug)))];
    if (!slugs.length) return new Map<string, Category>();
    const offers = await this.prisma.serviceOffering.findMany({
      where: { isActive: true, provider: visibleProvider(), service: { isActive: true, category: { slug: { in: slugs }, isActive: true } } },
      select: { providerId: true, service: { select: { id: true, name: true, category: { select: { id: true, slug: true, name: true } } } } },
      orderBy: [{ service: { name: 'asc' } }, { id: 'asc' }],
    });
    const found = new Map<string, Category>();
    for (const slug of slugs) {
      const own = offers.filter((offer) => offer.service.category.slug === slug);
      if (!own.length) continue;
      const service = bestService(kind, own.map((offer) => offer.service));
      found.set(slug, {
        slug,
        id: own[0].service.category.id,
        name: own[0].service.category.name,
        providers: new Set(own.map((offer) => offer.providerId)).size,
        service: service ? { id: service.id, name: service.name } : null,
      });
    }
    return new Map(keys.flatMap((key) => {
      const category = found.get(THINGS[key as Thing] ?? '');
      return category ? [[key, category] as const] : [];
    }));
  }

  private async own(userId: string, id: string) {
    const plan = await this.prisma.eventPlan.findFirst({ where: { id, userId }, select: { items: { select: { key: true, position: true } } } });
    if (!plan) throw new NotFoundException('Plan not found');
    return plan;
  }

  private async ownItem(userId: string, id: string) {
    const item = await this.prisma.eventPlanItem.findFirst({ where: { id, plan: { userId } }, select: { planId: true } });
    if (!item) throw new NotFoundException('This is not on your list any more');
    return item.planId;
  }
}
