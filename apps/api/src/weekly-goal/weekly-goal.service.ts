import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TIP_STEPS, type ProviderStep, type TipStep } from '../notifications/provider-tips';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderContextService } from '../providers/provider-context.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import type { GoalStep } from './goal-words';

const WEEK = 7 * 24 * 60 * 60 * 1000;
/** Fresh photos to add in a week. */
const PHOTOS = 3;

export interface WeeklyGoal {
  step: GoalStep;
  /** How much is still to do, of how much. */
  left: number;
  total: number;
}

/** What clients look for on a profile. The tips and the weekly goal ask for the same things. */
export const PROFILE = {
  logoUrl: true,
  locationId: true,
  user: { select: { avatarUrl: true } },
  services: { where: { isActive: true }, select: { basePrice: true, _count: { select: { images: true } } } },
  _count: { select: { availabilities: { where: { isActive: true } }, portfolios: true, serviceAreas: true } },
} satisfies Prisma.ProviderSelect;

export function missingSteps(provider: Prisma.ProviderGetPayload<{ select: typeof PROFILE }>): ProviderStep[] {
  const missing: ProviderStep[] = [];
  if (!provider._count.availabilities) missing.push('hours');
  if (provider.services.length && provider.services.every((service) => service.basePrice === null)) missing.push('price');
  if (!provider.logoUrl && !provider.user.avatarUrl) missing.push('photo');
  if (!provider._count.portfolios && provider.services.every((service) => !service._count.images)) missing.push('work');
  if (!provider.locationId && !provider._count.serviceAreas) missing.push('city');
  return missing;
}

/** Also what our search counts when it puts people in order. */
export const RANKED = {
  ...PROFILE,
  availabilityStatus: true,
  verificationStatus: true,
  yearsOfExperience: true,
  reviewCount: true,
} satisfies Prisma.ProviderSelect;

/** All that is left for a better place in search, most useful first. */
export function missingForTop(provider: Prisma.ProviderGetPayload<{ select: typeof RANKED }>): TipStep[] {
  const missing = new Set<TipStep>(missingSteps(provider));
  if (provider.availabilityStatus !== 'AVAILABLE') missing.add('available');
  // While we look at the papers there is nothing for them to do.
  if (['UNVERIFIED', 'REJECTED', 'EXPIRED'].includes(provider.verificationStatus)) missing.add('verify');
  if (!provider.yearsOfExperience) missing.add('experience');
  if (!provider.reviewCount) missing.add('review');
  return TIP_STEPS.filter((step) => missing.has(step));
}

/** How many people looked, and the one thing that helps most this week. */
@Injectable()
export class WeeklyGoalService {
  constructor(
    private prisma: PrismaService,
    private providerContext: ProviderContextService,
    private subscriptions: SubscriptionsService,
  ) {}

  async forUser(userId: string) {
    const provider = await this.providerContext.resolveForUser(userId);
    const now = Date.now();
    const [people, before, goal] = await Promise.all([
      this.people(provider.id, provider.userId, new Date(now - WEEK), new Date(now)),
      this.people(provider.id, provider.userId, new Date(now - 2 * WEEK), new Date(now - WEEK)),
      this.goal(provider.id),
    ]);
    return { people, before, goal };
  }

  /** Null when nothing is left to do this week. */
  async goal(providerId: string): Promise<WeeklyGoal | null> {
    const [waiting, provider, added, room] = await Promise.all([
      this.prisma.serviceRequest.count({
        where: { providerId, status: { in: ['OPEN', 'QUOTED'] }, quotes: { none: { providerId } } },
      }),
      this.prisma.provider.findUniqueOrThrow({ where: { id: providerId }, select: PROFILE }),
      this.prisma.portfolioImage.count({
        where: { mediaType: 'IMAGE', portfolio: { providerId }, createdAt: { gte: new Date(Date.now() - WEEK) } },
      }),
      this.subscriptions.portfolioPhotoRoom(providerId),
    ]);
    if (waiting) return { step: 'reply', left: waiting, total: waiting };
    const [step] = missingSteps(provider);
    if (step) return { step, left: 1, total: 1 };
    // Never ask for photos that the plan does not allow.
    const left = Math.min(PHOTOS - added, room ?? PHOTOS);
    return left > 0 ? { step: 'photos', left, total: added + left } : null;
  }

  /** Different signed-in people; visitors without an account are not known. */
  private async people(providerId: string, ownerId: string, from: Date, to: Date) {
    const services = await this.prisma.serviceOffering.findMany({ where: { providerId }, select: { id: true } });
    const seen = await this.prisma.userInteraction.findMany({
      where: {
        createdAt: { gte: from, lt: to },
        userId: { not: ownerId },
        OR: [
          { type: 'VIEW_PROVIDER', entityType: 'PROVIDER', entityId: providerId },
          { type: 'VIEW_SERVICE', entityType: 'SERVICE_OFFERING', entityId: { in: services.map(({ id }) => id) } },
        ],
      },
      distinct: ['userId'],
      select: { userId: true },
    });
    return seen.length;
  }
}
