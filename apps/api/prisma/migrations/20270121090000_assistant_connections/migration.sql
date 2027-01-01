-- Customers can let an AI assistant in. New tables only; nothing is changed or deleted.

-- CreateTable
CREATE TABLE "assistant_clients" (
    "id" TEXT NOT NULL,
    "redirectUris" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assistant_clients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assistant_connections" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "scopes" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "assistant_connections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assistant_codes" (
    "hash" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "redirectUri" TEXT NOT NULL,
    "challenge" TEXT NOT NULL,
    "scopes" TEXT[],
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "connectionId" TEXT,

    CONSTRAINT "assistant_codes_pkey" PRIMARY KEY ("hash")
);

-- CreateTable
CREATE TABLE "assistant_tokens" (
    "hash" TEXT NOT NULL,
    "connectionId" TEXT NOT NULL,
    "renews" BOOLEAN NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),

    CONSTRAINT "assistant_tokens_pkey" PRIMARY KEY ("hash")
);

-- CreateIndex
CREATE INDEX "assistant_connections_userId_endedAt_idx" ON "assistant_connections"("userId", "endedAt");

-- CreateIndex
CREATE INDEX "assistant_connections_clientId_idx" ON "assistant_connections"("clientId");

-- CreateIndex
CREATE INDEX "assistant_codes_expiresAt_idx" ON "assistant_codes"("expiresAt");

-- CreateIndex
CREATE INDEX "assistant_tokens_connectionId_idx" ON "assistant_tokens"("connectionId");

-- CreateIndex
CREATE INDEX "assistant_tokens_expiresAt_idx" ON "assistant_tokens"("expiresAt");

-- AddForeignKey
ALTER TABLE "assistant_connections" ADD CONSTRAINT "assistant_connections_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assistant_connections" ADD CONSTRAINT "assistant_connections_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "assistant_clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assistant_codes" ADD CONSTRAINT "assistant_codes_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "assistant_clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assistant_codes" ADD CONSTRAINT "assistant_codes_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "assistant_connections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assistant_tokens" ADD CONSTRAINT "assistant_tokens_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "assistant_connections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

