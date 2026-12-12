-- AI platform (additive, safe)
CREATE TYPE "AiTaskType" AS ENUM ('ASSISTANT_CHAT','SEARCH_PARSE','REQUEST_ASSIST','BOOKING_ASSIST','PROVIDER_DESCRIPTION','PROVIDER_PROFILE_TIPS','PROVIDER_REPLY','QUOTE_DRAFT','BUSINESS_INSIGHTS','TRANSLATION','SUPPORT_ANSWER');
CREATE TYPE "AiProviderName" AS ENUM ('GROQ','GEMINI','ANTHROPIC','OPENAI','MOCK');

CREATE TABLE "ai_settings" (
  "id" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "value" JSONB NOT NULL,
  "updatedBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ai_settings_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ai_settings_key_key" ON "ai_settings"("key");

CREATE TABLE "ai_usage_logs" (
  "id" TEXT NOT NULL,
  "userId" TEXT,
  "workspaceId" TEXT,
  "taskType" "AiTaskType" NOT NULL,
  "feature" TEXT NOT NULL,
  "provider" "AiProviderName" NOT NULL,
  "model" TEXT,
  "status" TEXT NOT NULL,
  "latencyMs" INTEGER,
  "inputTokens" INTEGER,
  "outputTokens" INTEGER,
  "estimatedCostUsd" DECIMAL(12,6),
  "errorCode" TEXT,
  "errorMessage" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ai_usage_logs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ai_usage_logs_createdAt_idx" ON "ai_usage_logs"("createdAt");
CREATE INDEX "ai_usage_logs_taskType_createdAt_idx" ON "ai_usage_logs"("taskType", "createdAt");
CREATE INDEX "ai_usage_logs_provider_createdAt_idx" ON "ai_usage_logs"("provider", "createdAt");
CREATE INDEX "ai_usage_logs_userId_createdAt_idx" ON "ai_usage_logs"("userId", "createdAt");

CREATE TABLE "ai_knowledge_entries" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "language" TEXT NOT NULL DEFAULT 'en',
  "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdBy" TEXT,
  "updatedBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ai_knowledge_entries_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ai_knowledge_entries_isActive_language_idx" ON "ai_knowledge_entries"("isActive", "language");
