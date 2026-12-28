-- Opens "Software engineering" in a "Technology" group. The live database still
-- has this category, closed, with offers from providers: it is opened again so
-- those offers come back. Nothing is deleted.

INSERT INTO "service_categories" ("id", "name", "slug", "isActive")
VALUES (gen_random_uuid()::text, 'Technology', 'technology', true)
ON CONFLICT ("slug") DO UPDATE SET "name" = 'Technology', "isActive" = true;

INSERT INTO "service_categories" ("id", "name", "slug", "parentId", "isActive")
SELECT gen_random_uuid()::text, 'Software engineering', 'technology-software-development', p."id", true
FROM "service_categories" p WHERE p."slug" = 'technology'
ON CONFLICT ("slug") DO UPDATE SET "name" = EXCLUDED."name", "parentId" = EXCLUDED."parentId", "isActive" = true;

-- App developers were in a category of their own, which stays closed.
UPDATE "services" s SET "categoryId" = c."id", "isActive" = true
FROM "service_categories" c, "service_categories" old
WHERE c."slug" = 'technology-software-development'
  AND old."slug" = 'technology-mobile-app-development'
  AND s."categoryId" = old."id"
  AND EXISTS (SELECT 1 FROM "service_offerings" o WHERE o."serviceId" = s."id")
  AND NOT EXISTS (SELECT 1 FROM "services" x WHERE x."categoryId" = c."id" AND x."slug" = s."slug");

INSERT INTO "services" ("id", "categoryId", "name", "slug", "isActive")
SELECT gen_random_uuid()::text, c."id", v."name", v."slug", true
FROM "service_categories" c,
  (VALUES
    ('Website development', 'website-development'),
    ('Mobile app development', 'mobile-app-development'),
    ('Custom software development', 'custom-software-development'),
    ('Website maintenance', 'website-maintenance')
  ) AS v("name", "slug")
WHERE c."slug" = 'technology-software-development'
ON CONFLICT ("categoryId", "slug") DO UPDATE SET "name" = EXCLUDED."name", "isActive" = true;

-- Services that providers already offer stay open too.
UPDATE "services" s SET "isActive" = true
FROM "service_categories" c
WHERE c."id" = s."categoryId" AND c."slug" = 'technology-software-development'
  AND EXISTS (SELECT 1 FROM "service_offerings" o WHERE o."serviceId" = s."id");

-- An old required question would stop a quick sign-up.
UPDATE "category_attributes" a SET "isRequired" = false
FROM "service_categories" c
WHERE c."id" = a."categoryId" AND c."slug" = 'technology-software-development';
