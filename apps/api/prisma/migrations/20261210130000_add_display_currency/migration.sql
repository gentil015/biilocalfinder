-- Additive: optional user display currency preference. NULL means use country/default currency.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "displayCurrency" TEXT;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_display_currency_format_chk') THEN
    ALTER TABLE "users" ADD CONSTRAINT "users_display_currency_format_chk" CHECK ("displayCurrency" IS NULL OR "displayCurrency" ~ '^[A-Z]{3}$');
  END IF;
END $$;
