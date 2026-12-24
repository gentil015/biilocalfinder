-- Objects declared in schema.prisma that no earlier migration created: they were
-- only ever applied by hand from prisma/manual-sql. A database built purely from
-- migrations was missing them, so posting a request, provider applications,
-- team invitations and provider experience/education all failed.
--
-- Additive and idempotent: a no-op wherever the objects already exist. Nothing is
-- dropped, renamed or rewritten.


DO $$ BEGIN
  CREATE TYPE "ProviderApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "assignedAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "assignedById" TEXT,
ADD COLUMN IF NOT EXISTS "assignedMembershipId" TEXT;

ALTER TABLE "service_requests" ADD COLUMN IF NOT EXISTS "assignedAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "assignedById" TEXT,
ADD COLUMN IF NOT EXISTS "assignedMembershipId" TEXT,
ADD COLUMN IF NOT EXISTS "isPublic" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS "provider_applications" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "providerType" "ProviderType" NOT NULL,
    "businessName" TEXT NOT NULL,
    "description" TEXT,
    "phone" TEXT,
    "yearsOfExperience" INTEGER,
    "registrationNumber" TEXT,
    "idNumber" TEXT,
    "websiteUrl" TEXT,
    "categories" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "ProviderApplicationStatus" NOT NULL DEFAULT 'PENDING',
    "decisionNote" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "provider_applications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "provider_experiences" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "organization" TEXT NOT NULL,
    "location" TEXT,
    "startDate" DATE NOT NULL,
    "endDate" DATE,
    "isCurrent" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "provider_experiences_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "provider_educations" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "school" TEXT NOT NULL,
    "degree" TEXT,
    "fieldOfStudy" TEXT,
    "skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "startDate" DATE,
    "endDate" DATE,
    "description" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "provider_educations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "workspace_invitations" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" "WorkspaceMemberRole" NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "invitedById" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "workspace_invitations_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "provider_applications_status_createdAt_idx" ON "provider_applications"("status", "createdAt");

CREATE INDEX IF NOT EXISTS "provider_applications_userId_idx" ON "provider_applications"("userId");

CREATE INDEX IF NOT EXISTS "provider_applications_reviewedById_idx" ON "provider_applications"("reviewedById");

CREATE INDEX IF NOT EXISTS "provider_experiences_providerId_idx" ON "provider_experiences"("providerId");

CREATE INDEX IF NOT EXISTS "provider_educations_providerId_idx" ON "provider_educations"("providerId");

CREATE UNIQUE INDEX IF NOT EXISTS "workspace_invitations_tokenHash_key" ON "workspace_invitations"("tokenHash");

CREATE INDEX IF NOT EXISTS "workspace_invitations_workspaceId_email_idx" ON "workspace_invitations"("workspaceId", "email");

CREATE INDEX IF NOT EXISTS "workspace_invitations_email_idx" ON "workspace_invitations"("email");

CREATE INDEX IF NOT EXISTS "bookings_assignedMembershipId_idx" ON "bookings"("assignedMembershipId");

CREATE INDEX IF NOT EXISTS "provider_subscriptions_providerId_status_idx" ON "provider_subscriptions"("providerId", "status");

CREATE INDEX IF NOT EXISTS "service_requests_assignedMembershipId_idx" ON "service_requests"("assignedMembershipId");

DO $$ BEGIN
  ALTER TABLE "provider_applications" ADD CONSTRAINT "provider_applications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "provider_applications" ADD CONSTRAINT "provider_applications_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "provider_experiences" ADD CONSTRAINT "provider_experiences_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "providers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "provider_educations" ADD CONSTRAINT "provider_educations_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "providers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "workspace_invitations" ADD CONSTRAINT "workspace_invitations_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "workspace_invitations" ADD CONSTRAINT "workspace_invitations_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_assignedMembershipId_fkey" FOREIGN KEY ("assignedMembershipId") REFERENCES "workspace_memberships"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "bookings" ADD CONSTRAINT "bookings_assignedMembershipId_fkey" FOREIGN KEY ("assignedMembershipId") REFERENCES "workspace_memberships"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
