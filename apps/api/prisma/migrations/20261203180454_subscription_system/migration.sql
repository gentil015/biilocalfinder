-- Adapt the existing subscription tables for the monetization lifecycle.
-- All operations are additive/backfill-oriented and preserve existing records.

ALTER TYPE "SubscriptionStatus" ADD VALUE IF NOT EXISTS 'PENDING';
ALTER TYPE "SubscriptionStatus" ADD VALUE IF NOT EXISTS 'SUSPENDED';

ALTER TABLE "subscription_plans"
  ADD COLUMN IF NOT EXISTS "slug" TEXT,
  ADD COLUMN IF NOT EXISTS "description" TEXT,
  ADD COLUMN IF NOT EXISTS "isDefault" BOOLEAN,
  ADD COLUMN IF NOT EXISTS "displayOrder" INTEGER,
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3);

UPDATE "subscription_plans"
SET "slug" = lower(regexp_replace("name", '[^a-zA-Z0-9]+', '-', 'g'))
WHERE "slug" IS NULL;
UPDATE "subscription_plans" SET "isDefault" = (upper("name") = 'FREE') WHERE "isDefault" IS NULL;
UPDATE "subscription_plans" SET "displayOrder" = CASE upper("name") WHEN 'FREE' THEN 0 WHEN 'STANDARD' THEN 1 WHEN 'PRO' THEN 2 ELSE 99 END WHERE "displayOrder" IS NULL;
UPDATE "subscription_plans" SET "updatedAt" = "createdAt" WHERE "updatedAt" IS NULL;

ALTER TABLE "subscription_plans"
  ALTER COLUMN "slug" SET NOT NULL,
  ALTER COLUMN "slug" SET DEFAULT 'free',
  ALTER COLUMN "isDefault" SET NOT NULL,
  ALTER COLUMN "isDefault" SET DEFAULT false,
  ALTER COLUMN "displayOrder" SET NOT NULL,
  ALTER COLUMN "displayOrder" SET DEFAULT 0,
  ALTER COLUMN "updatedAt" SET NOT NULL,
  ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;

CREATE UNIQUE INDEX IF NOT EXISTS "subscription_plans_workspaceType_slug_key"
ON "subscription_plans"("workspaceType", "slug");

CREATE TABLE IF NOT EXISTS "plan_entitlements" (
  "id" TEXT NOT NULL,
  "planId" TEXT NOT NULL,
  "featureKey" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "numericValue" INTEGER,
  "textValue" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "plan_entitlements_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "plan_entitlements_planId_featureKey_key"
ON "plan_entitlements"("planId", "featureKey");
CREATE INDEX IF NOT EXISTS "plan_entitlements_featureKey_idx"
ON "plan_entitlements"("featureKey");
ALTER TABLE "plan_entitlements" DROP CONSTRAINT IF EXISTS "plan_entitlements_planId_fkey";
ALTER TABLE "plan_entitlements"
  ADD CONSTRAINT "plan_entitlements_planId_fkey"
  FOREIGN KEY ("planId") REFERENCES "subscription_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "provider_subscriptions"
  ADD COLUMN IF NOT EXISTS "autoRenew" BOOLEAN,
  ADD COLUMN IF NOT EXISTS "cancelledAt" TIMESTAMP(3);
UPDATE "provider_subscriptions" SET "autoRenew" = false WHERE "autoRenew" IS NULL;
ALTER TABLE "provider_subscriptions"
  ALTER COLUMN "autoRenew" SET NOT NULL,
  ALTER COLUMN "autoRenew" SET DEFAULT false;

-- One non-cancelled active row per provider.
CREATE UNIQUE INDEX IF NOT EXISTS "provider_subscriptions_one_active_per_provider"
ON "provider_subscriptions"("providerId")
WHERE "status" = 'ACTIVE';

CREATE TABLE IF NOT EXISTS "subscription_histories" (
  "id" TEXT NOT NULL,
  "providerId" TEXT NOT NULL,
  "subscriptionId" TEXT,
  "previousPlanId" TEXT,
  "newPlanId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "reason" TEXT,
  "effectiveAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "subscription_histories_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "subscription_histories_providerId_createdAt_idx"
ON "subscription_histories"("providerId", "createdAt");
CREATE INDEX IF NOT EXISTS "subscription_histories_subscriptionId_idx"
ON "subscription_histories"("subscriptionId");
ALTER TABLE "subscription_histories" DROP CONSTRAINT IF EXISTS "subscription_histories_providerId_fkey";
ALTER TABLE "subscription_histories" DROP CONSTRAINT IF EXISTS "subscription_histories_subscriptionId_fkey";
ALTER TABLE "subscription_histories" DROP CONSTRAINT IF EXISTS "subscription_histories_previousPlanId_fkey";
ALTER TABLE "subscription_histories" DROP CONSTRAINT IF EXISTS "subscription_histories_newPlanId_fkey";
ALTER TABLE "subscription_histories"
  ADD CONSTRAINT "subscription_histories_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "providers"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "subscription_histories_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "provider_subscriptions"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "subscription_histories_previousPlanId_fkey" FOREIGN KEY ("previousPlanId") REFERENCES "subscription_plans"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "subscription_histories_newPlanId_fkey" FOREIGN KEY ("newPlanId") REFERENCES "subscription_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "subscription_transactions"
  ADD COLUMN IF NOT EXISTS "providerId" TEXT,
  ADD COLUMN IF NOT EXISTS "planId" TEXT,
  ADD COLUMN IF NOT EXISTS "merchantReference" TEXT,
  ADD COLUMN IF NOT EXISTS "paymentMethod" TEXT,
  ADD COLUMN IF NOT EXISTS "gatewayResponse" JSONB,
  ADD COLUMN IF NOT EXISTS "paidAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "failureReason" TEXT,
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3);

UPDATE "subscription_transactions" t
SET "providerId" = s."providerId",
    "planId" = s."planId",
    "updatedAt" = COALESCE(t."updatedAt", t."createdAt")
FROM "provider_subscriptions" s
WHERE t."subscriptionId" = s."id";

ALTER TABLE "subscription_transactions"
  ALTER COLUMN "providerId" SET NOT NULL,
  ALTER COLUMN "planId" SET NOT NULL,
  ALTER COLUMN "updatedAt" SET NOT NULL,
  ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;

CREATE UNIQUE INDEX IF NOT EXISTS "subscription_transactions_merchantReference_key"
ON "subscription_transactions"("merchantReference")
WHERE "merchantReference" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "subscription_transactions_providerId_createdAt_idx"
ON "subscription_transactions"("providerId", "createdAt");
CREATE INDEX IF NOT EXISTS "subscription_transactions_paymentProvider_paymentStatus_idx"
ON "subscription_transactions"("paymentProvider", "paymentStatus");

ALTER TABLE "subscription_transactions" DROP CONSTRAINT IF EXISTS "subscription_transactions_providerId_fkey";
ALTER TABLE "subscription_transactions" DROP CONSTRAINT IF EXISTS "subscription_transactions_planId_fkey";
ALTER TABLE "subscription_transactions"
  ADD CONSTRAINT "subscription_transactions_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "providers"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "subscription_transactions_planId_fkey" FOREIGN KEY ("planId") REFERENCES "subscription_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Backfill existing providers and automatically assign Free to future providers.
INSERT INTO "provider_subscriptions" ("id", "providerId", "planId", "status", "startDate", "createdAt", "updatedAt", "autoRenew")
SELECT
  md5(random()::text || clock_timestamp()::text),
  p.id,
  sp.id,
  'ACTIVE',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP,
  false
FROM "providers" p
JOIN LATERAL (
  SELECT plan.id
  FROM "subscription_plans" plan
  WHERE plan."workspaceType" = COALESCE(p."providerType", 'INDIVIDUAL')
    AND plan."isActive" = true
    AND (plan."isDefault" = true OR lower(plan."slug") = 'free')
  ORDER BY plan."isDefault" DESC, plan."displayOrder" ASC
  LIMIT 1
) sp ON true
WHERE NOT EXISTS (
  SELECT 1 FROM "provider_subscriptions" sub
  WHERE sub."providerId" = p.id AND sub.status = 'ACTIVE'
);

UPDATE "providers" p
SET "subscriptionStatus" = 'ACTIVE'
WHERE EXISTS (
  SELECT 1 FROM "provider_subscriptions" sub
  WHERE sub."providerId" = p.id AND sub.status = 'ACTIVE'
);

CREATE OR REPLACE FUNCTION assign_free_subscription_on_provider_insert()
RETURNS TRIGGER AS $$
DECLARE
  free_plan_id TEXT;
  subscription_id TEXT;
BEGIN
  SELECT plan.id INTO free_plan_id
  FROM "subscription_plans" plan
  WHERE plan."workspaceType" = COALESCE(NEW."providerType", 'INDIVIDUAL')
    AND plan."isActive" = true
    AND (plan."isDefault" = true OR lower(plan."slug") = 'free')
  ORDER BY plan."isDefault" DESC, plan."displayOrder" ASC
  LIMIT 1;

  IF free_plan_id IS NOT NULL THEN
    subscription_id := md5(random()::text || clock_timestamp()::text);
    INSERT INTO "provider_subscriptions"
      ("id", "providerId", "planId", "status", "startDate", "createdAt", "updatedAt", "autoRenew")
    VALUES
      (subscription_id, NEW.id, free_plan_id, 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, false);
    INSERT INTO "subscription_histories"
      ("id", "providerId", "subscriptionId", "newPlanId", "action", "reason", "effectiveAt", "createdAt")
    VALUES
      (md5(random()::text || clock_timestamp()::text), NEW.id, subscription_id, free_plan_id,
       'INITIAL_SUBSCRIPTION', 'Automatic Free plan assignment', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
    UPDATE "providers" SET "subscriptionStatus" = 'ACTIVE' WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS provider_assign_free_subscription ON "providers";
CREATE TRIGGER provider_assign_free_subscription
AFTER INSERT ON "providers"
FOR EACH ROW EXECUTE FUNCTION assign_free_subscription_on_provider_insert();
