ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'CHAT_NO_QUOTE_REMINDER';
-- One reminder when a chat has messages but no price after 24 hours.
ALTER TABLE "conversations" ADD COLUMN "quoteReminderSentAt" TIMESTAMP(3);
-- Chats from before this release are never reminded, so they count as handled.
UPDATE "conversations" SET "quoteReminderSentAt" = CURRENT_TIMESTAMP;
