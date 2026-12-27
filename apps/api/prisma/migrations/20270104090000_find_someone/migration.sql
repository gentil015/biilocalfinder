-- People who found nobody and asked us to look for someone.
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'FIND_SOMEONE_ASKED';

CREATE TYPE "FindSomeoneStatus" AS ENUM ('NEW', 'LOOKING', 'FOUND', 'CLOSED');

CREATE TABLE "find_someone_requests" (
    "id" TEXT NOT NULL,
    "need" TEXT NOT NULL,
    "place" TEXT NOT NULL,
    "name" TEXT,
    "phone" TEXT NOT NULL,
    "status" "FindSomeoneStatus" NOT NULL DEFAULT 'NEW',
    "note" TEXT,
    "sessionId" TEXT,
    "userId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "find_someone_requests_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "find_someone_requests_status_createdAt_idx" ON "find_someone_requests"("status", "createdAt");
CREATE INDEX "find_someone_requests_phone_idx" ON "find_someone_requests"("phone");
CREATE INDEX "analytics_events_createdAt_idx" ON "analytics_events"("createdAt");
ALTER TABLE "find_someone_requests" ADD CONSTRAINT "find_someone_requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
