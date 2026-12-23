-- Caps wrong guesses against an emailed six-digit reset code.
ALTER TABLE "password_reset_tokens" ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0;

-- Codes issued before this release were hashed without the account id, so they
-- can no longer be redeemed. Retire them; people simply request a new one.
UPDATE "password_reset_tokens" SET "usedAt" = CURRENT_TIMESTAMP WHERE "usedAt" IS NULL;

-- Reset codes are now looked up by account, never by hash.
DROP INDEX IF EXISTS "password_reset_tokens_tokenHash_idx";

CREATE INDEX IF NOT EXISTS "refresh_tokens_tokenHash_idx" ON "refresh_tokens"("tokenHash");
CREATE INDEX IF NOT EXISTS "service_requests_serviceId_status_idx" ON "service_requests"("serviceId", "status");
CREATE INDEX IF NOT EXISTS "reviews_clientId_idx" ON "reviews"("clientId");
CREATE INDEX IF NOT EXISTS "audit_logs_actorId_createdAt_idx" ON "audit_logs"("actorId", "createdAt");
CREATE INDEX IF NOT EXISTS "providers_locationId_idx" ON "providers"("locationId");
CREATE INDEX IF NOT EXISTS "reports_reporterId_idx" ON "reports"("reporterId");
