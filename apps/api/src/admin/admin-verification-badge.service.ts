import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AdminBadgeTargetType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogService } from '../common/services/audit-log.service';
import { SearchAdminBadgesQueryDto } from './dto/admin-badge.dto';

const BADGE_SELECT = {
  id: true,
  targetType: true,
  userId: true,
  providerId: true,
  status: true,
  reason: true,
  revocationReason: true,
  grantedAt: true,
  revokedAt: true,
  grantedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
  revokedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
} satisfies Prisma.AdminVerificationBadgeSelect;

@Injectable()
export class AdminVerificationBadgeService {
  constructor(
    private prisma: PrismaService,
    private auditLog: AuditLogService,
  ) {}

  // Search the accounts an admin can act on. Providers are returned nested
  // under their owner so a single search finds both a user badge target and
  // each of their provider profiles.
  async search(query: SearchAdminBadgesQueryDto) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = 20;
    const searchTerms = query.search?.trim().split(/\s+/).filter(Boolean) ?? [];
    const where: Prisma.UserWhereInput = searchTerms.length
      ? {
          AND: searchTerms.map((term) => ({
            OR: [
              { firstName: { contains: term, mode: 'insensitive' as const } },
              { lastName: { contains: term, mode: 'insensitive' as const } },
              { email: { contains: term, mode: 'insensitive' as const } },
              { phone: { contains: term, mode: 'insensitive' as const } },
              { providers: { some: { businessName: { contains: term, mode: 'insensitive' as const } } } },
            ],
          })),
        }
      : {};

    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          email: true,
          phone: true,
          firstName: true,
          lastName: true,
          role: true,
          status: true,
          emailVerified: true,
          phoneVerified: true,
          createdAt: true,
          adminBadge: { select: BADGE_SELECT },
          providers: {
            orderBy: { createdAt: 'asc' },
            select: {
              id: true,
              businessName: true,
              providerType: true,
              verificationStatus: true,
              availabilityStatus: true,
              adminBadge: { select: BADGE_SELECT },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  async grantUserBadge(adminId: string, userId: string, reason: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, firstName: true, lastName: true, email: true },
    });
    if (!user) throw new NotFoundException('User not found');

    const badge = await this.grant(adminId, 'USER', userId, reason);
    await this.auditLog.log(adminId, 'ADMIN_BADGE_GRANTED', 'User', userId, {
      targetType: 'USER',
      badgeId: badge.id,
      reason: reason.trim(),
      userName: `${user.firstName} ${user.lastName}`.trim(),
      userEmail: user.email,
    });
    return badge;
  }

  async revokeUserBadge(adminId: string, userId: string, reason: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, firstName: true, lastName: true, email: true },
    });
    if (!user) throw new NotFoundException('User not found');

    const badge = await this.revoke(adminId, 'USER', userId, reason);
    await this.auditLog.log(adminId, 'ADMIN_BADGE_REVOKED', 'User', userId, {
      targetType: 'USER',
      badgeId: badge.id,
      reason: reason.trim(),
      userName: `${user.firstName} ${user.lastName}`.trim(),
      userEmail: user.email,
    });
    return badge;
  }

  async grantProviderBadge(adminId: string, providerId: string, reason: string) {
    const provider = await this.prisma.provider.findUnique({
      where: { id: providerId },
      select: {
        id: true,
        userId: true,
        businessName: true,
        user: { select: { phoneVerified: true } },
      },
    });
    if (!provider) throw new NotFoundException('Provider not found');
    if (!provider.user.phoneVerified) {
      throw new BadRequestException('The provider owner must verify their phone number before a badge can be granted');
    }

    const badge = await this.grant(adminId, 'PROVIDER', providerId, reason);
    await this.auditLog.log(adminId, 'ADMIN_BADGE_GRANTED', 'Provider', providerId, {
      targetType: 'PROVIDER',
      badgeId: badge.id,
      reason: reason.trim(),
      userId: provider.userId,
      businessName: provider.businessName,
    });
    return badge;
  }

  async revokeProviderBadge(adminId: string, providerId: string, reason: string) {
    const provider = await this.prisma.provider.findUnique({
      where: { id: providerId },
      select: { id: true, userId: true, businessName: true },
    });
    if (!provider) throw new NotFoundException('Provider not found');

    const badge = await this.revoke(adminId, 'PROVIDER', providerId, reason);
    await this.auditLog.log(adminId, 'ADMIN_BADGE_REVOKED', 'Provider', providerId, {
      targetType: 'PROVIDER',
      badgeId: badge.id,
      reason: reason.trim(),
      userId: provider.userId,
      businessName: provider.businessName,
    });
    return badge;
  }

  private targetWhere(targetType: AdminBadgeTargetType, targetId: string) {
    return targetType === 'USER'
      ? ({ userId: targetId } as const)
      : ({ providerId: targetId } as const);
  }

  private async grant(
    adminId: string,
    targetType: AdminBadgeTargetType,
    targetId: string,
    reason: string,
  ) {
    const where = this.targetWhere(targetType, targetId);
    const cleanReason = reason.trim();
    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.adminVerificationBadge.findUnique({ where });
      if (existing?.status === 'ACTIVE') {
        throw new ConflictException(
          targetType === 'USER'
            ? 'This user already has an active admin badge'
            : 'This provider already has an active admin badge',
        );
      }

      if (existing) {
        // Re-granting after a revocation reuses the same row (one badge per
        // target) but records the new grant details. The audit log keeps the
        // complete action history.
        const updated = await tx.adminVerificationBadge.updateMany({
          where: { id: existing.id, status: 'REVOKED' },
          data: {
            status: 'ACTIVE',
            reason: cleanReason,
            revocationReason: null,
            grantedById: adminId,
            grantedAt: now,
            revokedById: null,
            revokedAt: null,
          },
        });
        if (updated.count === 0) {
          throw new ConflictException('This badge was changed by another administrator. Refresh and try again.');
        }
        return tx.adminVerificationBadge.findUniqueOrThrow({ where: { id: existing.id }, select: BADGE_SELECT });
      }

      try {
        return await tx.adminVerificationBadge.create({
          data: {
            targetType,
            ...(targetType === 'USER' ? { userId: targetId } : { providerId: targetId }),
            status: 'ACTIVE',
            reason: cleanReason,
            grantedById: adminId,
            grantedAt: now,
          },
          select: BADGE_SELECT,
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          throw new ConflictException('This target already has an admin badge. Refresh and try again.');
        }
        throw error;
      }
    });
  }

  private async revoke(
    adminId: string,
    targetType: AdminBadgeTargetType,
    targetId: string,
    reason: string,
  ) {
    const where = this.targetWhere(targetType, targetId);
    const cleanReason = reason.trim();

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.adminVerificationBadge.findUnique({ where });
      if (!existing || existing.status !== 'ACTIVE') {
        throw new BadRequestException(
          targetType === 'USER'
            ? 'This user has no active admin badge to revoke'
            : 'This provider has no active admin badge to revoke',
        );
      }

      const updated = await tx.adminVerificationBadge.updateMany({
        where: { id: existing.id, status: 'ACTIVE' },
        data: {
          status: 'REVOKED',
          revocationReason: cleanReason,
          revokedById: adminId,
          revokedAt: new Date(),
        },
      });
      if (updated.count === 0) {
        throw new BadRequestException('This badge was changed by another administrator. Refresh and try again.');
      }
      return tx.adminVerificationBadge.findUniqueOrThrow({ where: { id: existing.id }, select: BADGE_SELECT });
    });
  }
}
