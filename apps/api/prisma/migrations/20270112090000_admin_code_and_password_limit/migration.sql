CREATE TABLE "password_failures" (
    "id" TEXT NOT NULL,
    "account" TEXT NOT NULL,
    "place" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_failures_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "password_failures_account_createdAt_idx" ON "password_failures"("account", "createdAt");
CREATE INDEX "password_failures_createdAt_idx" ON "password_failures"("createdAt");

CREATE TABLE "admin_login_codes" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_login_codes_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "admin_login_codes_userId_createdAt_idx" ON "admin_login_codes"("userId", "createdAt");
ALTER TABLE "admin_login_codes" ADD CONSTRAINT "admin_login_codes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Admins log in one time again, now with the code. Older sessions never had one.
UPDATE "refresh_tokens" SET "revokedAt" = CURRENT_TIMESTAMP
WHERE "revokedAt" IS NULL AND "userId" IN (SELECT "id" FROM "users" WHERE "role" = 'ADMIN');
