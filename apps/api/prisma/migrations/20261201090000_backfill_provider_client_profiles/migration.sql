-- Providers can hire other providers, so they need a client profile to use the
-- customer experience. Provider-first signups were created without one; add it
-- for every provider account that is missing it.
INSERT INTO "client_profiles" ("id", "userId", "createdAt", "updatedAt")
SELECT gen_random_uuid(), u."id", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "users" u
LEFT JOIN "client_profiles" cp ON cp."userId" = u."id"
WHERE u."role" = 'PROVIDER' AND cp."id" IS NULL;
