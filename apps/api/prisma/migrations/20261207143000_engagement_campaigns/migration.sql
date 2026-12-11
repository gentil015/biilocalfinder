ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'SERVICE_DISCOVERY_SUMMARY';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PROVIDER_PERFORMANCE_SUMMARY';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'ENGAGEMENT_REENGAGEMENT';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'SERVICE_INFORMATION_REMINDER';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'FAVORITE_PROVIDER_UPDATE';

ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "campaignKey" TEXT;
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "openedAt" TIMESTAMP(3);
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "clickedAt" TIMESTAMP(3);
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "returnedAt" TIMESTAMP(3);
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "attributedBookings" INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS "notifications_campaignKey_createdAt_idx"
  ON "notifications"("campaignKey", "createdAt");
CREATE INDEX IF NOT EXISTS "notifications_userId_campaignKey_createdAt_idx"
  ON "notifications"("userId", "campaignKey", "createdAt");

CREATE TABLE IF NOT EXISTS "engagement_campaigns" (
  "key" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "frequencyDays" INTEGER NOT NULL DEFAULT 7,
  "scheduleHour" INTEGER NOT NULL DEFAULT 6,
  "titleTemplate" JSONB NOT NULL,
  "bodyTemplate" JSONB NOT NULL,
  "targetingRules" JSONB NOT NULL,
  "lastRunAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "engagement_campaigns_pkey" PRIMARY KEY ("key")
);