-- Modern messaging: safe retries, catch-up after being offline, replies,
-- reactions, edit/delete, shared locations and voice notes.
-- Additive only: nothing is dropped or renamed and no message text is touched.

ALTER TABLE "messages"
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "clientMessageId" TEXT,
  ADD COLUMN "replyToId" TEXT,
  ADD COLUMN "editedAt" TIMESTAMP(3),
  ADD COLUMN "deletedAt" TIMESTAMP(3),
  ADD COLUMN "latitude" DOUBLE PRECISION,
  ADD COLUMN "longitude" DOUBLE PRECISION,
  ADD COLUMN "locationLabel" TEXT;

-- Only fills the new column: existing messages last changed when they were
-- sent or read, not when this migration ran.
UPDATE "messages" SET "updatedAt" = COALESCE("readAt", "createdAt");

ALTER TABLE "message_attachments"
  ADD COLUMN "fileName" TEXT,
  ADD COLUMN "durationMs" INTEGER;

CREATE TABLE "message_reactions" (
  "id" TEXT NOT NULL,
  "messageId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "emoji" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "message_reactions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "messages_senderId_clientMessageId_key" ON "messages"("senderId", "clientMessageId");
CREATE INDEX "messages_conversationId_updatedAt_idx" ON "messages"("conversationId", "updatedAt");
CREATE INDEX "messages_replyToId_idx" ON "messages"("replyToId");
CREATE UNIQUE INDEX "message_reactions_messageId_userId_key" ON "message_reactions"("messageId", "userId");
CREATE INDEX "message_reactions_userId_idx" ON "message_reactions"("userId");

ALTER TABLE "messages" ADD CONSTRAINT "messages_replyToId_fkey" FOREIGN KEY ("replyToId") REFERENCES "messages"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "message_reactions" ADD CONSTRAINT "message_reactions_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "message_reactions" ADD CONSTRAINT "message_reactions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
