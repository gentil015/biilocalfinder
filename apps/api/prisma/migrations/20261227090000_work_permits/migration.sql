-- A permit for one type of work (electrical first), kept as a verification
-- record so documents stay private and an admin can suspend it.
ALTER TYPE "VerificationType" ADD VALUE IF NOT EXISTS 'LICENCE';
ALTER TABLE "verification_records" ADD COLUMN "categorySlug" TEXT;

-- Until when a provider who was live before permits were asked for may work
-- without one.
ALTER TABLE "providers" ADD COLUMN "licenceGraceUntil" TIMESTAMP(3);
CREATE INDEX "providers_licenceGraceUntil_idx" ON "providers"("licenceGraceUntil");

-- Switched off by us because the permit is missing or ended, not by the owner.
ALTER TABLE "service_offerings" ADD COLUMN "heldForLicence" BOOLEAN NOT NULL DEFAULT false;

-- Electricians who are live today get 30 days.
UPDATE "providers" p
SET "licenceGraceUntil" = NOW() + INTERVAL '30 days'
WHERE p."onboardingStep" = 'COMPLETED'
  AND EXISTS (
    SELECT 1 FROM "service_offerings" o
    JOIN "services" s ON s."id" = o."serviceId"
    JOIN "service_categories" c ON c."id" = s."categoryId"
    WHERE o."providerId" = p."id" AND o."isActive" AND c."slug" = 'home-services-electrical'
  );

-- Live providers whose electrical service was waiting for approval: the
-- service now waits for a permit instead.
UPDATE "service_offerings" o
SET "heldForLicence" = true
FROM "providers" p, "services" s, "service_categories" c
WHERE p."id" = o."providerId" AND s."id" = o."serviceId" AND c."id" = s."categoryId"
  AND c."slug" = 'home-services-electrical'
  AND NOT o."isActive"
  AND p."onboardingStep" = 'COMPLETED'
  AND EXISTS (
    SELECT 1 FROM "provider_applications" a
    WHERE a."providerId" = p."id" AND a."status" = 'PENDING' AND 'home-services-electrical' = ANY(a."categories")
  );
DELETE FROM "provider_applications" a
USING "providers" p
WHERE a."providerId" = p."id" AND a."status" = 'PENDING' AND p."onboardingStep" = 'COMPLETED'
  AND 'home-services-electrical' = ANY(a."categories");

-- New profiles waiting for approval with electrical work go back to setup,
-- where the reason tells them to add the permit.
WITH returned AS (
  UPDATE "provider_applications" a
  SET "status" = 'REJECTED', "reviewedAt" = NOW(), "updatedAt" = NOW(),
      "decisionNote" = 'We now need your permit for electrical work. Add it, then finish setup again.'
  FROM "providers" p
  WHERE a."providerId" = p."id" AND a."status" = 'PENDING' AND p."onboardingStep" = 'VERIFICATION'
    AND 'home-services-electrical' = ANY(a."categories")
  RETURNING a."providerId"
), reopened AS (
  UPDATE "providers" p SET "onboardingStep" = 'SERVICES_SETUP'
  FROM returned WHERE p."id" = returned."providerId"
  RETURNING p."workspaceId"
)
UPDATE "workspaces" w SET "onboardingStep" = 'SERVICES_SETUP'
FROM reopened WHERE w."id" = reopened."workspaceId";
