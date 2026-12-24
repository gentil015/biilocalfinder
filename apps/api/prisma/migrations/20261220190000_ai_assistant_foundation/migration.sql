-- AI assistant foundation (additive, safe; no existing table is modified).
-- Rollback: see rollback.sql in this directory.

CREATE TABLE "ai_conversations" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "title" TEXT NOT NULL DEFAULT 'New conversation',
  "language" TEXT NOT NULL DEFAULT 'en',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "archivedAt" TIMESTAMP(3),
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "ai_conversations_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ai_conversations_userId_deletedAt_updatedAt_idx" ON "ai_conversations"("userId", "deletedAt", "updatedAt");

CREATE TABLE "ai_messages" (
  "id" TEXT NOT NULL,
  "conversationId" TEXT NOT NULL,
  "role" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "uiBlocks" JSONB,
  "toolCalls" JSONB,
  "provider" TEXT,
  "model" TEXT,
  "tokensIn" INTEGER,
  "tokensOut" INTEGER,
  "latencyMs" INTEGER,
  "needsReview" BOOLEAN NOT NULL DEFAULT false,
  "reviewReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ai_messages_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ai_messages_conversationId_createdAt_idx" ON "ai_messages"("conversationId", "createdAt");

CREATE TABLE "ai_booking_drafts" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "conversationId" TEXT,
  "payload" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "confirmedBookingId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "usedAt" TIMESTAMP(3),
  CONSTRAINT "ai_booking_drafts_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ai_booking_drafts_userId_status_expiresAt_idx" ON "ai_booking_drafts"("userId", "status", "expiresAt");

CREATE TABLE "ai_tool_calls" (
  "id" TEXT NOT NULL,
  "messageId" TEXT,
  "tool" TEXT NOT NULL,
  "argsRedacted" JSONB NOT NULL,
  "resultSummary" TEXT,
  "status" TEXT NOT NULL,
  "durationMs" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ai_tool_calls_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ai_tool_calls_createdAt_idx" ON "ai_tool_calls"("createdAt");

CREATE TABLE "ai_usage_daily" (
  "userId" TEXT NOT NULL,
  "day" DATE NOT NULL,
  "messages" INTEGER NOT NULL DEFAULT 0,
  "tokensIn" INTEGER NOT NULL DEFAULT 0,
  "tokensOut" INTEGER NOT NULL DEFAULT 0,
  "costEstimate" DECIMAL(12,6),
  "voiceSeconds" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ai_usage_daily_pkey" PRIMARY KEY ("userId", "day")
);

CREATE TABLE "ai_feedback" (
  "id" TEXT NOT NULL,
  "messageId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "rating" INTEGER NOT NULL,
  "reason" TEXT,
  "comment" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ai_feedback_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ai_feedback_messageId_userId_key" ON "ai_feedback"("messageId", "userId");

CREATE TABLE "ai_support_escalations" (
  "id" TEXT NOT NULL,
  "userId" TEXT,
  "conversationId" TEXT,
  "messageId" TEXT,
  "reason" TEXT NOT NULL,
  "summary" TEXT,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ai_support_escalations_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ai_support_escalations_status_createdAt_idx" ON "ai_support_escalations"("status", "createdAt");

ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ai_messages" ADD CONSTRAINT "ai_messages_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "ai_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ai_booking_drafts" ADD CONSTRAINT "ai_booking_drafts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ai_booking_drafts" ADD CONSTRAINT "ai_booking_drafts_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "ai_conversations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ai_tool_calls" ADD CONSTRAINT "ai_tool_calls_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "ai_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ai_feedback" ADD CONSTRAINT "ai_feedback_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "ai_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
