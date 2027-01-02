-- A new group "Transport" with drivers. Nothing is changed or deleted.

INSERT INTO "service_categories" ("id", "name", "slug", "isActive")
VALUES (gen_random_uuid()::text, 'Transport', 'transport', true)
ON CONFLICT ("slug") DO UPDATE SET "name" = EXCLUDED."name", "parentId" = NULL, "isActive" = true;

INSERT INTO "service_categories" ("id", "name", "slug", "parentId", "isActive")
SELECT gen_random_uuid()::text, 'Drivers', 'transport-drivers', p."id", true
FROM "service_categories" p
WHERE p."slug" = 'transport'
ON CONFLICT ("slug") DO UPDATE SET "name" = EXCLUDED."name", "parentId" = EXCLUDED."parentId", "isActive" = true;

INSERT INTO "services" ("id", "categoryId", "name", "slug", "isActive")
SELECT gen_random_uuid()::text, c."id", v."name", trim(BOTH '-' FROM regexp_replace(lower(v."name"), '[^a-z0-9]+', '-', 'g')), true
FROM (VALUES
    ('Driver for your car'),
    ('Driver for one day'),
    ('Driver every month'),
    ('Driver for a long trip'),
    ('Driver to take you home at night'),
    ('School run driver'),
    ('Car with a driver'),
    ('Wedding car with a driver'),
    ('Airport pick-up'),
    ('Tour driver'),
    ('Truck driver'),
    ('Driving lessons')
  ) AS v("name")
JOIN "service_categories" c ON c."slug" = 'transport-drivers'
ON CONFLICT ("categoryId", "slug") DO UPDATE SET "isActive" = true;

INSERT INTO "services" ("id", "categoryId", "name", "slug", "isActive")
SELECT gen_random_uuid()::text, c."id", c."name" || ' (general)', 'general', true
FROM "service_categories" c
WHERE c."slug" = 'transport-drivers'
ON CONFLICT ("categoryId", "slug") DO UPDATE SET "isActive" = true;
