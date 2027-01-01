-- One general service for each kind of work, so a provider can start with
-- "Plumbing" and choose exact services later. Nothing is changed or deleted.
INSERT INTO "services" ("id", "categoryId", "name", "slug", "isActive")
SELECT gen_random_uuid()::text, c."id", c."name" || ' (general)', 'general', true
FROM "service_categories" c
WHERE c."parentId" IS NOT NULL AND c."isActive"
ON CONFLICT ("categoryId", "slug") DO NOTHING;
