-- Business tools: saved offers, branches, private customer notes, team planning
-- and passing jobs from an agency to a provider it manages.
-- Additive only: nothing is dropped, renamed or rewritten. (Generated diffs also
-- propose dropping the PostGIS/pgvector columns and extra indexes, which are
-- managed in raw SQL. Those lines were removed on purpose.)

-- CreateEnum
CREATE TYPE "DelegationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED');

-- New notification types. Not used inside this migration, so one transaction is fine.
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'AGENCY_INVITATION';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'JOB_PASSED_ON';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'JOB_PASSED_ON_UPDATE';

-- AlterTable
ALTER TABLE "bookings" ADD COLUMN     "branchId" TEXT,
ADD COLUMN     "clientPaidAt" TIMESTAMP(3),
ADD COLUMN     "expectedMinutes" INTEGER;

-- AlterTable
ALTER TABLE "provider_team_members" ADD COLUMN     "declinedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "workspace_memberships" ADD COLUMN     "branchId" TEXT;

-- CreateTable
CREATE TABLE "quote_templates" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price" DECIMAL(12,2),
    "estimatedDuration" TEXT,
    "description" TEXT,
    "materials" TEXT,
    "includedItems" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "excludedItems" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quote_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "branches" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "phone" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "branches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_notes" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_delegations" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "agencyId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "status" "DelegationStatus" NOT NULL DEFAULT 'PENDING',
    "providerShare" DECIMAL(12,2),
    "note" TEXT,
    "declineReason" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "respondedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "providerPaidAt" TIMESTAMP(3),

    CONSTRAINT "job_delegations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "quote_templates_providerId_idx" ON "quote_templates"("providerId");

-- CreateIndex
CREATE UNIQUE INDEX "branches_workspaceId_name_key" ON "branches"("workspaceId", "name");

-- CreateIndex
CREATE INDEX "customer_notes_providerId_clientId_idx" ON "customer_notes"("providerId", "clientId");

-- CreateIndex
CREATE INDEX "job_delegations_agencyId_createdAt_idx" ON "job_delegations"("agencyId", "createdAt");

-- CreateIndex
CREATE INDEX "job_delegations_providerId_status_idx" ON "job_delegations"("providerId", "status");

-- CreateIndex
CREATE INDEX "job_delegations_bookingId_idx" ON "job_delegations"("bookingId");

-- CreateIndex
CREATE INDEX "bookings_providerId_scheduledAt_idx" ON "bookings"("providerId", "scheduledAt");

-- AddForeignKey
ALTER TABLE "workspace_memberships" ADD CONSTRAINT "workspace_memberships_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_templates" ADD CONSTRAINT "quote_templates_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "providers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branches" ADD CONSTRAINT "branches_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_notes" ADD CONSTRAINT "customer_notes_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "providers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_notes" ADD CONSTRAINT "customer_notes_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "client_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_delegations" ADD CONSTRAINT "job_delegations_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_delegations" ADD CONSTRAINT "job_delegations_agencyId_fkey" FOREIGN KEY ("agencyId") REFERENCES "providers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_delegations" ADD CONSTRAINT "job_delegations_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "providers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- A job can be with only one provider at a time. Declined and cancelled rows
-- stay as history.
CREATE UNIQUE INDEX "job_delegations_one_open_per_booking" ON "job_delegations"("bookingId") WHERE "status" IN ('PENDING', 'ACCEPTED');
