import { UnauthorizedException } from '@nestjs/common';
import { RestrictionType } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

/** The account behind a key, if it may still be used. Every kind of sign-in asks here on every request. */
export async function activeAccount(prisma: PrismaService, id: string) {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      role: true,
      firstName: true,
      status: true,
      accountRestrictions: {
        where: {
          status: 'ACTIVE',
          restrictionType: {
            in: [RestrictionType.TEMPORARY_SUSPENSION, RestrictionType.PERMANENT_SUSPENSION],
          },
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
        select: { id: true },
        take: 1,
      },
    },
  });
  if (!user || user.status !== 'ACTIVE') {
    throw new UnauthorizedException('Account is not active');
  }
  if (user.accountRestrictions.length > 0) {
    throw new UnauthorizedException('Account access is temporarily restricted');
  }
  return user;
}
