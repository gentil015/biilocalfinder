-- The BII Promise: a client whose job went wrong asks us for another provider.
-- And the price guide: what a service usually costs, checked by an admin.
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PROMISE_ASKED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PROMISE_ABOUT_YOU';

CREATE TYPE "PromiseReason" AS ENUM ('NO_SHOW', 'CANCELLED', 'BAD_WORK');
CREATE TYPE "PromiseStatus" AS ENUM ('NEW', 'WORKING', 'HELPED', 'CLOSED');

CREATE TABLE "promise_claims" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "reason" "PromiseReason" NOT NULL,
    "note" TEXT,
    "status" "PromiseStatus" NOT NULL DEFAULT 'NEW',
    "adminNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "promise_claims_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "promise_claims_bookingId_key" ON "promise_claims"("bookingId");
CREATE INDEX "promise_claims_status_createdAt_idx" ON "promise_claims"("status", "createdAt");
ALTER TABLE "promise_claims" ADD CONSTRAINT "promise_claims_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TYPE "GuideUnit" AS ENUM ('JOB', 'HOUR', 'DAY', 'MONTH', 'PERSON');

CREATE TABLE "service_prices" (
    "serviceId" TEXT NOT NULL,
    "unit" "GuideUnit" NOT NULL DEFAULT 'JOB',
    "low" INTEGER NOT NULL,
    "high" INTEGER NOT NULL,
    "withoutParts" BOOLEAN NOT NULL DEFAULT false,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "service_prices_pkey" PRIMARY KEY ("serviceId")
);
ALTER TABLE "service_prices" ADD CONSTRAINT "service_prices_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "services"("id") ON DELETE CASCADE ON UPDATE CASCADE;
