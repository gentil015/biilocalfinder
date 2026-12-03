-- Idempotent correction for existing individual-plan rows created by an
-- earlier seed that used illustrative prices and service limits.
UPDATE "subscription_plans"
SET
  "slug" = 'free',
  "price" = 0,
  "currency" = 'RWF',
  "billingInterval" = 'MONTHLY',
  "maxServices" = 3,
  "maxPortfolioImages" = 3,
  "isActive" = true,
  "isDefault" = true,
  "displayOrder" = 0,
  "features" = '{"visibility":"standard","search_visibility_multiplier":1.0,"analytics":"none","subscription_badge":null}'::jsonb,
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "workspaceType" = 'INDIVIDUAL' AND upper("name") = 'FREE';

UPDATE "subscription_plans"
SET
  "slug" = 'standard',
  "price" = 4890,
  "currency" = 'RWF',
  "billingInterval" = 'MONTHLY',
  "maxServices" = 10,
  "maxPortfolioImages" = 10,
  "isActive" = true,
  "isDefault" = false,
  "displayOrder" = 1,
  "features" = '{"visibility":"standard","search_visibility_multiplier":1.2,"analytics":"basic","enhanced_profile":true,"subscription_badge":"Standard"}'::jsonb,
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "workspaceType" = 'INDIVIDUAL' AND upper("name") = 'STANDARD';

UPDATE "subscription_plans"
SET
  "slug" = 'pro',
  "price" = 14960,
  "currency" = 'RWF',
  "billingInterval" = 'MONTHLY',
  "maxServices" = 30,
  "maxPortfolioImages" = 30,
  "isActive" = true,
  "isDefault" = false,
  "displayOrder" = 2,
  "features" = '{"visibility":"priority","search_visibility_multiplier":1.5,"analytics":"advanced","enhanced_profile":true,"featured_provider":true,"subscription_badge":"Pro"}'::jsonb,
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "workspaceType" = 'INDIVIDUAL' AND upper("name") = 'PRO';

INSERT INTO "plan_entitlements" ("id", "planId", "featureKey", "enabled", "numericValue", "textValue", "createdAt", "updatedAt")
SELECT md5(random()::text || clock_timestamp()::text), p.id, 'max_active_services', true,
       CASE upper(p."name") WHEN 'FREE' THEN 3 WHEN 'STANDARD' THEN 10 WHEN 'PRO' THEN 30 ELSE p."maxServices" END,
       NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "subscription_plans" p
WHERE p."workspaceType" = 'INDIVIDUAL' AND upper(p."name") IN ('FREE', 'STANDARD', 'PRO')
ON CONFLICT ("planId", "featureKey") DO UPDATE
SET "enabled" = true,
    "numericValue" = EXCLUDED."numericValue",
    "updatedAt" = CURRENT_TIMESTAMP;

INSERT INTO "plan_entitlements" ("id", "planId", "featureKey", "enabled", "numericValue", "textValue", "createdAt", "updatedAt")
SELECT md5(random()::text || clock_timestamp()::text), p.id, 'max_portfolio_images', true,
       CASE upper(p."name") WHEN 'FREE' THEN 3 WHEN 'STANDARD' THEN 10 WHEN 'PRO' THEN 30 ELSE p."maxPortfolioImages" END,
       NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "subscription_plans" p
WHERE p."workspaceType" = 'INDIVIDUAL' AND upper(p."name") IN ('FREE', 'STANDARD', 'PRO')
ON CONFLICT ("planId", "featureKey") DO UPDATE
SET "enabled" = true,
    "numericValue" = EXCLUDED."numericValue",
    "updatedAt" = CURRENT_TIMESTAMP;
