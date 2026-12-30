ALTER TABLE "users" ADD COLUMN "jobPhoneAlerts" BOOLEAN NOT NULL DEFAULT true;

CREATE TYPE "JobAlertStatus" AS ENUM ('SENT', 'ACCEPTED', 'PRICED', 'DECLINED');

CREATE TABLE "job_alerts" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "messageId" TEXT,
    "status" "JobAlertStatus" NOT NULL DEFAULT 'SENT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "answeredAt" TIMESTAMP(3),

    CONSTRAINT "job_alerts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "job_alerts_token_key" ON "job_alerts"("token");
CREATE UNIQUE INDEX "job_alerts_messageId_key" ON "job_alerts"("messageId");
CREATE UNIQUE INDEX "job_alerts_requestId_userId_key" ON "job_alerts"("requestId", "userId");
CREATE INDEX "job_alerts_phone_createdAt_idx" ON "job_alerts"("phone", "createdAt");
CREATE INDEX "job_alerts_channel_createdAt_idx" ON "job_alerts"("channel", "createdAt");

ALTER TABLE "job_alerts" ADD CONSTRAINT "job_alerts_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "service_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "job_alerts" ADD CONSTRAINT "job_alerts_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "providers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "job_alerts" ADD CONSTRAINT "job_alerts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
