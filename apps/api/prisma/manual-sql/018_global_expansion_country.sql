-- 018_global_expansion_country.sql
-- Global expansion: add countryCode to users/providers (default RW), backfill existing users to RW.
-- SAFE / NON-DESTRUCTIVE: additive columns + constraints + indexes only. No drops, no data deletion.
-- Run manually after review. Supports dry-run style counts via SELECTs before/after.

BEGIN;

-- 1) Add columns (nullable-safe then defaulted)
ALTER TABLE users ADD COLUMN IF NOT EXISTS "countryCode" TEXT;
ALTER TABLE providers ADD COLUMN IF NOT EXISTS "countryCode" TEXT;

-- 2) Backfill existing rows to RW (idempotent). Existing users MUST remain/become RW.
UPDATE users SET "countryCode" = 'RW' WHERE "countryCode" IS NULL OR btrim("countryCode") = '';
UPDATE providers SET "countryCode" = 'RW' WHERE "countryCode" IS NULL OR btrim("countryCode") = '';

-- 3) Defaults + not null
ALTER TABLE users ALTER COLUMN "countryCode" SET DEFAULT 'RW';
ALTER TABLE providers ALTER COLUMN "countryCode" SET DEFAULT 'RW';
ALTER TABLE users ALTER COLUMN "countryCode" SET NOT NULL;
ALTER TABLE providers ALTER COLUMN "countryCode" SET NOT NULL;

-- 4) ISO-3166-1 alpha-2 format constraint (uppercase two letters)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_country_code_format_chk') THEN
    ALTER TABLE users ADD CONSTRAINT users_country_code_format_chk CHECK ("countryCode" ~ '^[A-Z]{2}$');
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'providers_country_code_format_chk') THEN
    ALTER TABLE providers ADD CONSTRAINT providers_country_code_format_chk CHECK ("countryCode" ~ '^[A-Z]{2}$');
  END IF;
END $$;

-- 5) Indexes
CREATE INDEX IF NOT EXISTS users_country_code_idx ON users("countryCode");
CREATE INDEX IF NOT EXISTS providers_country_code_idx ON providers("countryCode");

COMMIT;

-- Verification (run after commit)
-- SELECT COUNT(*) AS total_users, COUNT(*) FILTER (WHERE "countryCode"='RW') AS rw_users, COUNT(*) FILTER (WHERE "countryCode" <> 'RW') AS non_rw_users FROM users;
-- SELECT COUNT(*) AS total_providers, COUNT(*) FILTER (WHERE "countryCode"='RW') AS rw_providers FROM providers;
