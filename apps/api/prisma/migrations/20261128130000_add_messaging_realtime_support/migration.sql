CREATE TABLE IF NOT EXISTS "expo_push_subscriptions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "deviceName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "expo_push_subscriptions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "expo_push_subscriptions_token_key" ON "expo_push_subscriptions"("token");
CREATE INDEX IF NOT EXISTS "expo_push_subscriptions_userId_idx" ON "expo_push_subscriptions"("userId");
CREATE INDEX IF NOT EXISTS "conversation_participants_clientId_idx" ON "conversation_participants"("clientId");
CREATE INDEX IF NOT EXISTS "conversation_participants_providerId_idx" ON "conversation_participants"("providerId");
CREATE INDEX IF NOT EXISTS "messages_conversationId_createdAt_idx" ON "messages"("conversationId", "createdAt");

ALTER TABLE "expo_push_subscriptions" ADD CONSTRAINT "expo_push_subscriptions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
