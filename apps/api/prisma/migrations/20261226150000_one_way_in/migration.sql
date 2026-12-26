-- Same rules for every way of becoming a provider.

-- 1. Say which profile an approval belongs to.
ALTER TABLE "provider_applications" ADD COLUMN "providerId" TEXT;
ALTER TABLE "provider_applications" ADD CONSTRAINT "provider_applications_providerId_fkey"
  FOREIGN KEY ("providerId") REFERENCES "providers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "provider_applications_providerId_idx" ON "provider_applications"("providerId");

-- Earlier approvals created the applicant's first profile. Link them, so
-- someone who is still in setup is not reviewed a second time.
UPDATE "provider_applications" a
SET "providerId" = p.id
FROM (SELECT DISTINCT ON ("userId") "userId", id FROM "providers" ORDER BY "userId", "createdAt") p
WHERE a."userId" = p."userId" AND a.status = 'APPROVED';

-- 2. Three older types all mean "I work alone" and have no plans. The enum
-- values stay: Postgres cannot drop them without rebuilding every column.
UPDATE "providers" SET "providerType" = 'INDIVIDUAL'
WHERE "providerType"::text IN ('FREELANCER', 'TECHNICIAN', 'MOBILE_SERVICE');
UPDATE "workspaces" SET "type" = 'INDIVIDUAL'
WHERE "type"::text IN ('FREELANCER', 'TECHNICIAN', 'MOBILE_SERVICE');
UPDATE "provider_applications" SET "providerType" = 'INDIVIDUAL'
WHERE "providerType"::text IN ('FREELANCER', 'TECHNICIAN', 'MOBILE_SERVICE');

-- 3. Businesses added in the mobile app were marked as finished while empty.
-- Only profiles with no place and no service at all go back to setup, so
-- nobody a client could really book is touched.
WITH empty AS (
  UPDATE "providers" p
  SET "onboardingStep" = 'PROFILE_DETAILS', "onboardingCompletedAt" = NULL
  WHERE p."onboardingStep" = 'COMPLETED'
    AND p."locationId" IS NULL
    AND NOT EXISTS (SELECT 1 FROM "service_offerings" o WHERE o."providerId" = p.id)
    AND NOT EXISTS (SELECT 1 FROM "bookings" b WHERE b."providerId" = p.id)
  RETURNING p."workspaceId"
)
UPDATE "workspaces" w
SET "onboardingStep" = 'PROFILE_DETAILS', "onboardingCompletedAt" = NULL
FROM empty WHERE w.id = empty."workspaceId";
