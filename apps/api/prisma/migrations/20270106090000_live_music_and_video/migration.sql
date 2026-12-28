-- Opens "Live music and MC" and "Video editing" again. The live database still
-- has both, closed, with offers from providers. Nothing is deleted.

INSERT INTO "service_categories" ("id", "name", "slug", "parentId", "isActive")
SELECT gen_random_uuid()::text, v."name", v."slug", p."id", true
FROM (VALUES
    ('Live music and MC', 'events-mc-entertainment', 'events'),
    ('Video editing', 'technology-video-editing', 'technology')
  ) AS v("name", "slug", "parent")
JOIN "service_categories" p ON p."slug" = v."parent"
ON CONFLICT ("slug") DO UPDATE SET "name" = EXCLUDED."name", "parentId" = EXCLUDED."parentId", "isActive" = true;

INSERT INTO "services" ("id", "categoryId", "name", "slug", "isActive")
SELECT gen_random_uuid()::text, c."id", v."name", v."slug", true
FROM (VALUES
    ('events-mc-entertainment', 'Live band', 'live-band'),
    ('events-mc-entertainment', 'Wedding MC', 'wedding-mc'),
    ('events-mc-entertainment', 'Event MC', 'event-mc'),
    ('events-mc-entertainment', 'Singer', 'singer'),
    ('events-mc-entertainment', 'Traditional dance group', 'traditional-dance-group'),
    ('technology-video-editing', 'Video editing', 'video-editing'),
    ('technology-video-editing', 'Wedding video editing', 'wedding-video-editing'),
    ('technology-video-editing', 'Music video editing', 'music-video-editing'),
    ('technology-video-editing', 'Social media video editing', 'social-media-video-editing')
  ) AS v("category", "name", "slug")
JOIN "service_categories" c ON c."slug" = v."category"
ON CONFLICT ("categoryId", "slug") DO UPDATE SET "name" = EXCLUDED."name", "isActive" = true;

-- The old list had only "Hosting" for all of this, which now reads like website
-- hosting. Bands move to "Live band"; everyone else there is an MC.
UPDATE "service_offerings" o SET "serviceId" = new."id"
FROM "providers" p, "services" old, "services" new, "service_categories" c
WHERE p."id" = o."providerId" AND old."id" = o."serviceId"
  AND c."slug" = 'events-mc-entertainment'
  AND old."categoryId" = c."id" AND old."slug" = 'hosting' AND new."categoryId" = c."id"
  AND new."slug" = CASE WHEN concat_ws(' ', o."title", p."businessName") ~* '\m(band|live music|sound ?track)' THEN 'live-band' ELSE 'event-mc' END
  AND NOT EXISTS (SELECT 1 FROM "service_offerings" x WHERE x."providerId" = o."providerId" AND x."serviceId" = new."id");

-- Any other service that providers already offer here stays open too.
UPDATE "services" s SET "isActive" = true
FROM "service_categories" c
WHERE c."id" = s."categoryId" AND c."slug" IN ('events-mc-entertainment', 'technology-video-editing')
  AND EXISTS (SELECT 1 FROM "service_offerings" o WHERE o."serviceId" = s."id");

-- An old required question would stop a quick sign-up.
UPDATE "category_attributes" a SET "isRequired" = false
FROM "service_categories" c
WHERE c."id" = a."categoryId" AND c."slug" IN ('events-mc-entertainment', 'technology-video-editing');
