-- A "Business services" group. Advisory firms found nothing that fits them when
-- they signed up. Nothing is deleted.

INSERT INTO "service_categories" ("id", "name", "slug", "isActive")
VALUES (gen_random_uuid()::text, 'Business services', 'business', true)
ON CONFLICT ("slug") DO UPDATE SET "name" = EXCLUDED."name", "isActive" = true;

INSERT INTO "service_categories" ("id", "name", "slug", "parentId", "isActive")
SELECT gen_random_uuid()::text, v."name", v."slug", p."id", true
FROM (VALUES
    ('Business advice', 'business-business-advice'),
    ('Accounting and tax', 'business-accounting-and-tax')
  ) AS v("name", "slug")
JOIN "service_categories" p ON p."slug" = 'business'
ON CONFLICT ("slug") DO UPDATE SET "name" = EXCLUDED."name", "parentId" = EXCLUDED."parentId", "isActive" = true;

INSERT INTO "services" ("id", "categoryId", "name", "slug", "isActive")
SELECT gen_random_uuid()::text, c."id", v."name", trim(BOTH '-' FROM regexp_replace(lower(v."name"), '[^a-z0-9]+', '-', 'g')), true
FROM (VALUES
    ('business-business-advice', 'Business advice'),
    ('business-business-advice', 'Business plan writing'),
    ('business-business-advice', 'Business registration help'),
    ('business-business-advice', 'Project proposal writing'),
    ('business-business-advice', 'Market research'),
    ('business-business-advice', 'HR and staff advice'),
    ('business-business-advice', 'Staff training'),
    ('business-accounting-and-tax', 'Bookkeeping'),
    ('business-accounting-and-tax', 'Tax declaration'),
    ('business-accounting-and-tax', 'Financial reports'),
    ('business-accounting-and-tax', 'Audit preparation'),
    ('business-accounting-and-tax', 'Payroll'),
    ('business-accounting-and-tax', 'Budget and money advice')
  ) AS v("category", "name")
JOIN "service_categories" c ON c."slug" = v."category"
ON CONFLICT ("categoryId", "slug") DO UPDATE SET "name" = EXCLUDED."name", "isActive" = true;

-- An old required question would stop a quick sign-up.
UPDATE "category_attributes" a SET "isRequired" = false
FROM "service_categories" c
WHERE c."id" = a."categoryId" AND c."slug" LIKE 'business-%';
