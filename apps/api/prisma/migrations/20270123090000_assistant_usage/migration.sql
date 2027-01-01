-- A limit per connection and daily numbers. Only additions; nothing is changed or deleted.

-- AlterTable
ALTER TABLE "assistant_connections" ADD COLUMN     "hourCalls" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "hourStartedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "assistant_usage" (
    "day" DATE NOT NULL,
    "tool" TEXT NOT NULL,
    "calls" INTEGER NOT NULL DEFAULT 0,
    "refused" INTEGER NOT NULL DEFAULT 0,
    "failed" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "assistant_usage_pkey" PRIMARY KEY ("day","tool")
);

