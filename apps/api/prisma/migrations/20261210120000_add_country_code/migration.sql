-- Additive global-expansion countryCode. Non-destructive, idempotent backfill.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "countryCode" TEXT;
ALTER TABLE "providers" ADD COLUMN IF NOT EXISTS "countryCode" TEXT;

UPDATE "users" SET "countryCode" = 'RW' WHERE "countryCode" IS NULL OR btrim("countryCode") = '';
UPDATE "providers" SET "countryCode" = 'RW' WHERE "countryCode" IS NULL OR btrim("countryCode") = '';

ALTER TABLE "users" ALTER COLUMN "countryCode" SET DEFAULT 'RW';
ALTER TABLE "providers" ALTER COLUMN "countryCode" SET DEFAULT 'RW';
ALTER TABLE "users" ALTER COLUMN "countryCode" SET NOT NULL;
ALTER TABLE "providers" ALTER COLUMN "countryCode" SET NOT NULL;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_country_code_format_chk') THEN
    ALTER TABLE "users" ADD CONSTRAINT "users_country_code_format_chk" CHECK ("countryCode" ~ '^[A-Z]{2}$');
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'providers_country_code_format_chk') THEN
    ALTER TABLE "providers" ADD CONSTRAINT "providers_country_code_format_chk" CHECK ("countryCode" ~ '^[A-Z]{2}$');
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "users_countryCode_idx" ON "users"("countryCode");
CREATE INDEX IF NOT EXISTS "providers_countryCode_idx" ON "providers"("countryCode");
