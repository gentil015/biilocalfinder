-- "I need someone now".
ALTER TABLE "service_requests" ADD COLUMN "urgent" BOOLEAN NOT NULL DEFAULT false;

-- The provider says "I am on my way" and "I have arrived". No position is kept.
ALTER TABLE "bookings" ADD COLUMN "onTheWayAt" TIMESTAMP(3), ADD COLUMN "arriveBy" TIMESTAMP(3), ADD COLUMN "arrivedAt" TIMESTAMP(3);

ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'BOOKING_ON_THE_WAY';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'BOOKING_ARRIVED';
