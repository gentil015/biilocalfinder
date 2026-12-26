import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma, Provider, ProviderType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogService } from '../common/services/audit-log.service';

// A person approves these before they go public. Everyone else goes live as
// soon as setup is finished. The rule is the same for every way in: sign-up,
// "Become a provider" and adding another business.
export const REVIEWED_TYPES: ProviderType[] = ['BUSINESS', 'AGENCY'];
export const REVIEWED_CATEGORIES = ['home-services-electrical'];

export function reviewedCategories(slugs: string[]): string[] {
  return REVIEWED_CATEGORIES.filter((slug) => slugs.includes(slug));
}

export function needsReview(
  type: ProviderType,
  categories: string[],
  approvals: { providerType: ProviderType; categories: string[] }[] = [],
): boolean {
  if (REVIEWED_TYPES.includes(type) && !approvals.some((a) => a.providerType === type)) return true;
  return reviewedCategories(categories).some((slug) => !approvals.some((a) => a.categories.includes(slug)));
}

type Db = Prisma.TransactionClient;

@Injectable()
export class ProviderReviewService {
  constructor(
    private prisma: PrismaService,
    private auditLog: AuditLogService,
  ) {}

  async isNeeded(provider: Pick<Provider, 'id'>, type: ProviderType, categories: string[], db: Db = this.prisma) {
    if (!needsReview(type, categories)) return false;
    const approvals = await db.providerApplication.findMany({
      where: { providerId: provider.id, status: 'APPROVED' },
      select: { providerType: true, categories: true },
    });
    return needsReview(type, categories, approvals);
  }

  /** Categories of the services this profile has switched on. */
  async offeredCategories(providerId: string, db: Db = this.prisma): Promise<string[]> {
    const offerings = await db.serviceOffering.findMany({
      where: { providerId, isActive: true },
      select: { service: { select: { category: { select: { slug: true } } } } },
    });
    return [...new Set(offerings.map((offering) => offering.service.category.slug))];
  }

  /**
   * Puts this profile in the admin queue, or refreshes the entry already there
   * so the admin decides on what the profile says now. The database allows one
   * waiting entry per person.
   */
  async request(provider: Provider, categories: string[], db: Db = this.prisma) {
    const waiting = await db.providerApplication.findFirst({ where: { userId: provider.userId, status: 'PENDING' } });
    if (waiting?.providerId && waiting.providerId !== provider.id) {
      throw new ConflictException('Another business of yours is waiting for approval. Try again after we decide on it.');
    }
    const data = {
      providerId: provider.id,
      providerType: provider.providerType ?? 'INDIVIDUAL',
      businessName: provider.businessName,
      description: provider.description ?? provider.bio,
      phone: provider.phone,
      yearsOfExperience: provider.yearsOfExperience,
      registrationNumber: provider.registrationNumber,
      categories,
    };
    if (waiting) return db.providerApplication.update({ where: { id: waiting.id }, data });
    const created = await db.providerApplication.create({ data: { userId: provider.userId, ...data } });
    await this.auditLog.log(provider.userId, 'PROVIDER_REVIEW_REQUESTED', 'ProviderApplication', created.id, {
      providerId: provider.id,
      categories,
    });
    return created;
  }

  /** The profile changed so that nobody needs to approve it any more. */
  async withdraw(providerId: string, db: Db = this.prisma) {
    await db.providerApplication.deleteMany({ where: { providerId, status: 'PENDING' } });
  }

  /** What an unfinished profile is told about its review. */
  async latest(providerId: string) {
    return this.prisma.providerApplication.findFirst({
      where: { providerId },
      orderBy: { createdAt: 'desc' },
      select: { status: true, decisionNote: true, createdAt: true },
    });
  }
}
