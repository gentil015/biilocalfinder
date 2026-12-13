-- Provider-name search ("find Dushime Gentil").
--
-- Search has always matched the business name with full-text search. This
-- script makes provider *people* searchable too and adds optional typo
-- tolerance, without making either feature mandatory:
--   * full-text indexes cover businessName, the owner's first+last name and
--     representativeName, so exact/prefix names work on every database;
--   * pg_trgm adds fuzzy matching ("Dushimee" -> "Dushime Gentil") and is
--     skipped cleanly when the extension cannot be installed.
--
-- Run once after 018_global_expansion_country.sql:
--   psql "$DATABASE_URL" -f prisma/manual-sql/019_provider_name_search.sql

-- Full-text name indexes. The expressions must stay byte-identical to the
-- ones in search/postgres-provider-search.service.ts or Postgres will not use
-- them.
CREATE INDEX IF NOT EXISTS providers_business_name_fts_idx
  ON "providers" USING GIN (to_tsvector('english', "businessName"));

CREATE INDEX IF NOT EXISTS providers_representative_name_fts_idx
  ON "providers" USING GIN (to_tsvector('english', coalesce("representativeName", '')));

CREATE INDEX IF NOT EXISTS users_full_name_fts_idx
  ON "users" USING GIN (to_tsvector('english', "firstName" || ' ' || "lastName"));

-- Optional typo tolerance. Extension creation can fail on a restricted
-- database user; that must not abort the rest of the script, and search
-- already falls back to full-text-only names when pg_trgm is absent.
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_trgm;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pg_trgm could not be enabled (%); provider-name search will use full-text matching only', SQLERRM;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') THEN
    CREATE INDEX IF NOT EXISTS providers_business_name_trgm_idx
      ON "providers" USING GIN (lower("businessName") gin_trgm_ops);

    CREATE INDEX IF NOT EXISTS providers_representative_name_trgm_idx
      ON "providers" USING GIN (lower(coalesce("representativeName", '')) gin_trgm_ops);

    CREATE INDEX IF NOT EXISTS users_full_name_trgm_idx
      ON "users" USING GIN (lower("firstName" || ' ' || "lastName") gin_trgm_ops);

    CREATE INDEX IF NOT EXISTS users_reversed_full_name_trgm_idx
      ON "users" USING GIN (lower("lastName" || ' ' || "firstName") gin_trgm_ops);
  ELSE
    RAISE NOTICE 'pg_trgm is not installed; skipping fuzzy provider-name indexes';
  END IF;
END $$;
