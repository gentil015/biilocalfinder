ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'HIRE_ASKED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'HIRE_CLAIMED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'HIRE_CONFIRMED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'HIRE_DENIED';

CREATE TYPE "HireCheckStatus" AS ENUM ('ASKED', 'YES', 'NO', 'CONFIRMED', 'DENIED', 'CLOSED');

CREATE TABLE "hire_checks" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "status" "HireCheckStatus" NOT NULL DEFAULT 'ASKED',
    "price" DECIMAL(12,2),
    "currency" TEXT NOT NULL DEFAULT 'RWF',
    "doneOn" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "answeredAt" TIMESTAMP(3),
    "confirmedAt" TIMESTAMP(3),
    CONSTRAINT "hire_checks_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "hire_checks_conversationId_key" ON "hire_checks"("conversationId");
ALTER TABLE "hire_checks" ADD CONSTRAINT "hire_checks_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "bookings" ADD COLUMN "confirmedLater" BOOLEAN NOT NULL DEFAULT false;

-- Chats from before this release are never asked, so they count as handled.
INSERT INTO "hire_checks" ("id", "conversationId", "status") SELECT gen_random_uuid()::text, "id", 'CLOSED' FROM "conversations";
