-- Admin-granted verification badges. Deliberately separate from
-- VerificationRecord / Provider.verificationStatus and the user's
-- emailVerified / phoneVerified flags, so these badges can be granted and
-- revoked without touching the normal verification workflow.

-- CreateEnum
CREATE TYPE "AdminBadgeTargetType" AS ENUM ('USER', 'PROVIDER');

-- CreateEnum
CREATE TYPE "AdminBadgeStatus" AS ENUM ('ACTIVE', 'REVOKED');

-- CreateTable
CREATE TABLE "admin_verification_badges" (
    "id" TEXT NOT NULL,
    "targetType" "AdminBadgeTargetType" NOT NULL,
    "userId" TEXT,
    "providerId" TEXT,
    "status" "AdminBadgeStatus" NOT NULL DEFAULT 'ACTIVE',
    "reason" VARCHAR(500) NOT NULL,
    "revocationReason" VARCHAR(500),
    "grantedById" TEXT NOT NULL,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedById" TEXT,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "admin_verification_badges_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "admin_verification_badges_userId_key" ON "admin_verification_badges"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "admin_verification_badges_providerId_key" ON "admin_verification_badges"("providerId");

-- CreateIndex
CREATE INDEX "admin_verification_badges_targetType_status_idx" ON "admin_verification_badges"("targetType", "status");

-- CreateIndex
CREATE INDEX "admin_verification_badges_status_grantedAt_idx" ON "admin_verification_badges"("status", "grantedAt");

-- AddForeignKey
ALTER TABLE "admin_verification_badges" ADD CONSTRAINT "admin_verification_badges_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_verification_badges" ADD CONSTRAINT "admin_verification_badges_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "providers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_verification_badges" ADD CONSTRAINT "admin_verification_badges_grantedById_fkey" FOREIGN KEY ("grantedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_verification_badges" ADD CONSTRAINT "admin_verification_badges_revokedById_fkey" FOREIGN KEY ("revokedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- A badge must point at exactly one target, and its targetType must match.
ALTER TABLE "admin_verification_badges"
  ADD CONSTRAINT "admin_verification_badges_exactly_one_target"
  CHECK (
    ("targetType" = 'USER' AND "userId" IS NOT NULL AND "providerId" IS NULL)
    OR
    ("targetType" = 'PROVIDER' AND "providerId" IS NOT NULL AND "userId" IS NULL)
  );
