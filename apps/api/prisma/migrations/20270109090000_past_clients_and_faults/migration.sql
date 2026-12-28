-- Words from clients who hired a provider before the platform. They never
-- count in the rating. And faults of the website, app and server.
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PAST_CLIENT_WROTE';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PAST_CLIENT_SHOWN';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'APP_FAULT';

CREATE TYPE "PastClientStatus" AS ENUM ('INVITED', 'WAITING', 'SHOWN', 'REFUSED');

CREATE TABLE "past_clients" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" "PastClientStatus" NOT NULL DEFAULT 'INVITED',
    "phone" TEXT,
    "work" TEXT,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "wroteAt" TIMESTAMP(3),
    "decidedAt" TIMESTAMP(3),

    CONSTRAINT "past_clients_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "past_clients_token_key" ON "past_clients"("token");
CREATE UNIQUE INDEX "past_clients_providerId_phone_key" ON "past_clients"("providerId", "phone");
CREATE INDEX "past_clients_status_wroteAt_idx" ON "past_clients"("status", "wroteAt");
ALTER TABLE "past_clients" ADD CONSTRAINT "past_clients_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "providers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TYPE "FaultSource" AS ENUM ('WEB', 'APP', 'API');

CREATE TABLE "faults" (
    "id" TEXT NOT NULL,
    "source" "FaultSource" NOT NULL,
    "message" TEXT NOT NULL,
    "page" TEXT,
    "stack" TEXT,
    "device" TEXT,
    "count" INTEGER NOT NULL DEFAULT 1,
    "firstAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "toldAt" TIMESTAMP(3),
    "fixedAt" TIMESTAMP(3),

    CONSTRAINT "faults_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "faults_fixedAt_lastAt_idx" ON "faults"("fixedAt", "lastAt");
