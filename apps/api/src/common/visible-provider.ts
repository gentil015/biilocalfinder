import { Prisma } from '@prisma/client';

/**
 * Who clients may see. Every public place that shows providers uses these, so
 * an account an admin suspends disappears from all of them at once. Search
 * runs its own SQL and says the same thing in `VISIBLE_OWNER_SQL`.
 */
export const visibleOwner = () =>
  ({
    status: { notIn: ['SUSPENDED', 'DEACTIVATED'] },
    accountRestrictions: {
      none: {
        status: 'ACTIVE',
        restrictionType: {
          in: ['PROVIDER_VISIBILITY_RESTRICTED', 'TEMPORARY_SUSPENSION', 'PERMANENT_SUSPENSION'],
        },
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
    },
  }) satisfies Prisma.UserWhereInput;

/** Setup finished and, where our rule asks for it, approved; and not suspended. */
export const visibleProvider = () =>
  ({
    onboardingStep: 'COMPLETED',
    verificationStatus: { not: 'SUSPENDED' },
    user: visibleOwner(),
  }) satisfies Prisma.ProviderWhereInput;

/** Expects the owner joined as `u`. */
export const VISIBLE_OWNER_SQL = Prisma.sql`u.status NOT IN ('SUSPENDED', 'DEACTIVATED')
  AND NOT EXISTS (
    SELECT 1
    FROM account_restrictions ar
    WHERE ar."userId" = u.id
      AND ar.status = 'ACTIVE'
      AND ar."restrictionType" IN ('PROVIDER_VISIBILITY_RESTRICTED', 'TEMPORARY_SUSPENSION', 'PERMANENT_SUSPENSION')
      AND (ar."expiresAt" IS NULL OR ar."expiresAt" > NOW())
  )`;
