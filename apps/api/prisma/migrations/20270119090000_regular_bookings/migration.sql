-- The same work with the same person, again and again.
CREATE TYPE "RegularEvery" AS ENUM ('WEEK', 'TWO_WEEKS', 'MONTH');
CREATE TYPE "RegularStatus" AS ENUM ('ASKED', 'ACTIVE', 'DECLINED', 'ENDED');

CREATE TABLE "regular_bookings" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "firstBookingId" TEXT NOT NULL,
    "every" "RegularEvery" NOT NULL,
    "status" "RegularStatus" NOT NULL DEFAULT 'ASKED',
    "startAt" TIMESTAMP(3) NOT NULL,
    "nextAt" TIMESTAMP(3) NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'RWF',
    "answeredAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "regular_bookings_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "regular_bookings_status_nextAt_idx" ON "regular_bookings"("status", "nextAt");
CREATE INDEX "regular_bookings_clientId_idx" ON "regular_bookings"("clientId");
CREATE INDEX "regular_bookings_providerId_idx" ON "regular_bookings"("providerId");
CREATE INDEX "regular_bookings_firstBookingId_idx" ON "regular_bookings"("firstBookingId");
-- Two quick presses must not start it twice.
CREATE UNIQUE INDEX "regular_bookings_one_open" ON "regular_bookings"("clientId", "providerId", "serviceId") WHERE "status" IN ('ASKED', 'ACTIVE');
ALTER TABLE "regular_bookings" ADD CONSTRAINT "regular_bookings_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "client_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "regular_bookings" ADD CONSTRAINT "regular_bookings_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "providers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "regular_bookings" ADD CONSTRAINT "regular_bookings_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "services"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "regular_bookings" ADD CONSTRAINT "regular_bookings_firstBookingId_fkey" FOREIGN KEY ("firstBookingId") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "bookings" ADD COLUMN "regularId" TEXT;
CREATE INDEX "bookings_regularId_idx" ON "bookings"("regularId");
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_regularId_fkey" FOREIGN KEY ("regularId") REFERENCES "regular_bookings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'BOOKING_REGULAR_ASKED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'BOOKING_REGULAR_YES';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'BOOKING_REGULAR_NO';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'BOOKING_REGULAR_STOPPED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'BOOKING_VISIT_PLANNED';
