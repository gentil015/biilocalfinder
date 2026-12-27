-- Boards, event plans, home reminders, and messages about new work by people you follow.
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PROVIDER_NEW_WORK';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'HOME_REMINDER';

ALTER TABLE "portfolios" ADD COLUMN "followersToldAt" TIMESTAMP(3);
-- Work that is already there is not news.
UPDATE "portfolios" SET "followersToldAt" = "createdAt";

CREATE TABLE "idea_boards" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "shareToken" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "idea_boards_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "idea_board_items" (
    "boardId" TEXT NOT NULL,
    "savedIdeaId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "idea_board_items_pkey" PRIMARY KEY ("boardId","savedIdeaId")
);

CREATE TABLE "event_plans" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "date" DATE,
    "guests" INTEGER,
    "place" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_plans_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "event_plan_items" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "key" TEXT,
    "name" TEXT,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "serviceRequestId" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "event_plan_items_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "home_reminders" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "everyMonths" INTEGER NOT NULL,
    "nextAt" DATE NOT NULL,
    "providerId" TEXT,
    "serviceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "home_reminders_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "idea_boards_shareToken_key" ON "idea_boards"("shareToken");

CREATE INDEX "idea_boards_userId_idx" ON "idea_boards"("userId");

CREATE INDEX "idea_board_items_savedIdeaId_idx" ON "idea_board_items"("savedIdeaId");

CREATE INDEX "event_plans_userId_idx" ON "event_plans"("userId");

CREATE INDEX "event_plan_items_planId_idx" ON "event_plan_items"("planId");

CREATE INDEX "event_plan_items_serviceRequestId_idx" ON "event_plan_items"("serviceRequestId");

CREATE INDEX "home_reminders_userId_idx" ON "home_reminders"("userId");

CREATE INDEX "home_reminders_nextAt_idx" ON "home_reminders"("nextAt");

ALTER TABLE "idea_boards" ADD CONSTRAINT "idea_boards_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "idea_board_items" ADD CONSTRAINT "idea_board_items_boardId_fkey" FOREIGN KEY ("boardId") REFERENCES "idea_boards"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "idea_board_items" ADD CONSTRAINT "idea_board_items_savedIdeaId_fkey" FOREIGN KEY ("savedIdeaId") REFERENCES "saved_ideas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "event_plans" ADD CONSTRAINT "event_plans_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "event_plan_items" ADD CONSTRAINT "event_plan_items_planId_fkey" FOREIGN KEY ("planId") REFERENCES "event_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "event_plan_items" ADD CONSTRAINT "event_plan_items_serviceRequestId_fkey" FOREIGN KEY ("serviceRequestId") REFERENCES "service_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "home_reminders" ADD CONSTRAINT "home_reminders_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "home_reminders" ADD CONSTRAINT "home_reminders_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "providers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "home_reminders" ADD CONSTRAINT "home_reminders_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "services"("id") ON DELETE SET NULL ON UPDATE CASCADE;
