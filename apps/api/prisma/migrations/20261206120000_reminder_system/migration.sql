-- Reminder/notification system expansion (idempotent where possible)

ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'BOOKING_PENDING_RESPONSE_REMINDER';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'REVIEW_REQUEST';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'MESSAGE_UNREAD_REMINDER';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'SERVICE_REQUEST_PENDING_REMINDER';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PROFILE_INCOMPLETE_REMINDER';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PHONE_VERIFICATION_REMINDER';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'VERIFICATION_PENDING_REMINDER';

ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "reminder24hSentAt" TIMESTAMP(3);
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "reminder2hSentAt" TIMESTAMP(3);
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "reminder30mSentAt" TIMESTAMP(3);
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "pendingResponseReminderSentAt" TIMESTAMP(3);
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "reviewRequestSentAt" TIMESTAMP(3);
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "reviewFollowUpSentAt" TIMESTAMP(3);

ALTER TABLE "provider_subscriptions" ADD COLUMN IF NOT EXISTS "reminder7dSentAt" TIMESTAMP(3);
ALTER TABLE "provider_subscriptions" ADD COLUMN IF NOT EXISTS "reminder3dSentAt" TIMESTAMP(3);
ALTER TABLE "provider_subscriptions" ADD COLUMN IF NOT EXISTS "reminder1dSentAt" TIMESTAMP(3);
ALTER TABLE "provider_subscriptions" ADD COLUMN IF NOT EXISTS "expiredNoticeSentAt" TIMESTAMP(3);
ALTER TABLE "provider_subscriptions" ADD COLUMN IF NOT EXISTS "followUpSentAt" TIMESTAMP(3);

ALTER TABLE "service_requests" ADD COLUMN IF NOT EXISTS "pendingReminderSentAt" TIMESTAMP(3);
ALTER TABLE "conversations" ADD COLUMN IF NOT EXISTS "unreadReminderSentAt" TIMESTAMP(3);

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "profileReminderSentAt" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "phoneReminderSentAt" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "verificationReminderSentAt" TIMESTAMP(3);

-- Helpful scan indexes for schedulers (safe/no-op if already present)
CREATE INDEX IF NOT EXISTS "bookings_status_scheduledAt_idx" ON "bookings"("status", "scheduledAt");
CREATE INDEX IF NOT EXISTS "bookings_status_completedAt_idx" ON "bookings"("status", "completedAt");
CREATE INDEX IF NOT EXISTS "provider_subscriptions_status_endDate_idx" ON "provider_subscriptions"("status", "endDate");
CREATE INDEX IF NOT EXISTS "service_requests_status_createdAt_idx" ON "service_requests"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "conversations_unreadReminderSentAt_idx" ON "conversations"("unreadReminderSentAt");
CREATE INDEX IF NOT EXISTS "users_phoneReminderSentAt_idx" ON "users"("phoneReminderSentAt");
CREATE INDEX IF NOT EXISTS "users_profileReminderSentAt_idx" ON "users"("profileReminderSentAt");
CREATE INDEX IF NOT EXISTS "users_verificationReminderSentAt_idx" ON "users"("verificationReminderSentAt");
