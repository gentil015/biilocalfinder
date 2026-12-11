-- Plan-gated portfolio media (spec §6 + §7): FREE is limited to a small
-- number of photos and no video, STANDARD/PRO unlock more photos and a video
-- allowance. Photos and videos are counted separately across the provider's
-- whole portfolio.

ALTER TABLE "subscription_plans"
  ADD COLUMN IF NOT EXISTS "maxPortfolioVideos" INTEGER;

-- Seed defaults by plan tier. These are editable afterwards through the
-- admin plan endpoints, exactly like maxServices/maxPortfolioImages.
UPDATE "subscription_plans"
SET
  "maxPortfolioVideos" = CASE upper("name")
    WHEN 'FREE' THEN 0
    WHEN 'STANDARD' THEN 3
    WHEN 'PRO' THEN 10
    ELSE "maxPortfolioVideos"
  END,
  "updatedAt" = CURRENT_TIMESTAMP
WHERE upper("name") IN ('FREE', 'STANDARD', 'PRO');

-- Mirror the column into the entitlement table the enforcement engine reads.
INSERT INTO "plan_entitlements" ("id", "planId", "featureKey", "enabled", "numericValue", "textValue", "createdAt", "updatedAt")
SELECT
  md5(random()::text || clock_timestamp()::text),
  p.id,
  'max_portfolio_videos',
  true,
  CASE upper(p."name") WHEN 'FREE' THEN 0 WHEN 'STANDARD' THEN 3 WHEN 'PRO' THEN 10 ELSE p."maxPortfolioVideos" END,
  NULL,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "subscription_plans" p
WHERE upper(p."name") IN ('FREE', 'STANDARD', 'PRO')
ON CONFLICT ("planId", "featureKey") DO UPDATE
SET
  "enabled" = true,
  "numericValue" = EXCLUDED."numericValue",
  "updatedAt" = CURRENT_TIMESTAMP;

-- Keep the image entitlement in sync for any plan that has not had it seeded
-- yet (older databases only received it for INDIVIDUAL plans).
INSERT INTO "plan_entitlements" ("id", "planId", "featureKey", "enabled", "numericValue", "textValue", "createdAt", "updatedAt")
SELECT
  md5(random()::text || clock_timestamp()::text),
  p.id,
  'max_portfolio_images',
  true,
  p."maxPortfolioImages",
  NULL,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "subscription_plans" p
WHERE p."maxPortfolioImages" IS NOT NULL
ON CONFLICT ("planId", "featureKey") DO UPDATE
SET
  "enabled" = EXCLUDED."enabled",
  "numericValue" = EXCLUDED."numericValue",
  "updatedAt" = CURRENT_TIMESTAMP;
