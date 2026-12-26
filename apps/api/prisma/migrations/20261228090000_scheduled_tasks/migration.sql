-- When each timed job last ran. Replaces the job schedules kept in Redis.
CREATE TABLE "scheduled_tasks" (
    "name" TEXT NOT NULL,
    "lastRunAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "scheduled_tasks_pkey" PRIMARY KEY ("name")
);
