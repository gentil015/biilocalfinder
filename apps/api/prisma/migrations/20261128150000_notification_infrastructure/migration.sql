ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'BOOKING_CANCELLED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'BOOKING_RESCHEDULED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'BOOKING_STARTED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'REVIEW_REPORTED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'REVIEW_MODERATED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'REVIEW_RATING_CHANGED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PAYMENT_INITIATED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PAYMENT_PENDING';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PAYMENT_SUCCEEDED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PAYMENT_FAILED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'REFUND_INITIATED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'REFUND_COMPLETED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'SUBSCRIPTION_STARTED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'SUBSCRIPTION_RENEWED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'SUBSCRIPTION_PAYMENT_FAILED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'ACCOUNT_WELCOME';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'ACCOUNT_VERIFIED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'ACCOUNT_UPDATED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PHONE_VERIFIED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PASSWORD_CHANGED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PASSWORD_RESET_REQUESTED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'NEW_LOGIN';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'SECURITY_ALERT';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'SERVICE_LISTING_APPROVED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'SERVICE_LISTING_REJECTED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'SYSTEM_ANNOUNCEMENT';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'MAINTENANCE_SCHEDULED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'POLICY_UPDATE';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'FEATURE_AVAILABLE';

ALTER TYPE "NotificationCategory" ADD VALUE IF NOT EXISTS 'PAYMENTS';
ALTER TYPE "NotificationCategory" ADD VALUE IF NOT EXISTS 'ACCOUNT';
ALTER TYPE "NotificationCategory" ADD VALUE IF NOT EXISTS 'SECURITY';
ALTER TYPE "NotificationCategory" ADD VALUE IF NOT EXISTS 'SYSTEM';

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "quietHoursEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "quietHoursStart" TEXT NOT NULL DEFAULT '22:00';
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "quietHoursEnd" TEXT NOT NULL DEFAULT '07:00';
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "notificationTimezone" TEXT NOT NULL DEFAULT 'Africa/Kigali';

ALTER TABLE "notification_preferences" ADD COLUMN IF NOT EXISTS "sms" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "notification_preferences" ADD COLUMN IF NOT EXISTS "whatsapp" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "eventKey" TEXT;
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "archivedAt" TIMESTAMP(3);
DROP INDEX IF EXISTS "notifications_userId_eventKey_key";
CREATE UNIQUE INDEX "notifications_userId_eventKey_key" ON "notifications"("userId", "eventKey");

CREATE TABLE IF NOT EXISTS "notification_outbox" (
    "id" TEXT NOT NULL,
    "eventKey" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "payload" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),
    CONSTRAINT "notification_outbox_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "notification_outbox_eventKey_key" ON "notification_outbox"("eventKey");
CREATE INDEX IF NOT EXISTS "notification_outbox_status_availableAt_idx" ON "notification_outbox"("status", "availableAt");

CREATE TABLE IF NOT EXISTS "notification_deliveries" (
    "id" TEXT NOT NULL,
    "eventKey" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "provider" TEXT,
    "providerMessageId" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "error" TEXT,
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "notification_deliveries_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "notification_deliveries_eventKey_channel_key" ON "notification_deliveries"("eventKey", "channel");
CREATE INDEX IF NOT EXISTS "notification_deliveries_userId_createdAt_idx" ON "notification_deliveries"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "notification_deliveries_status_idx" ON "notification_deliveries"("status");

ALTER TABLE "notification_outbox" ADD CONSTRAINT "notification_outbox_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
