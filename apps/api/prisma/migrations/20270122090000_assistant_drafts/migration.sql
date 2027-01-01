-- What an assistant wants to do, kept until the customer agreed. A new table only.

-- CreateTable
CREATE TABLE "assistant_drafts" (
    "id" TEXT NOT NULL,
    "connectionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "target" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "resultId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assistant_drafts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "assistant_drafts_connectionId_idx" ON "assistant_drafts"("connectionId");

-- CreateIndex
CREATE INDEX "assistant_drafts_userId_usedAt_idx" ON "assistant_drafts"("userId", "usedAt");

-- CreateIndex
CREATE INDEX "assistant_drafts_expiresAt_idx" ON "assistant_drafts"("expiresAt");

-- AddForeignKey
ALTER TABLE "assistant_drafts" ADD CONSTRAINT "assistant_drafts_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "assistant_connections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

