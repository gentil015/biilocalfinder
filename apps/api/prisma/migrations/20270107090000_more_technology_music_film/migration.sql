-- More services in "Technology" and a new "Music and film" group, which takes
-- over "Video editing". Nothing is deleted, and offers keep their service.

INSERT INTO "service_categories" ("id", "name", "slug", "isActive")
VALUES (gen_random_uuid()::text, 'Music and film', 'music-film', true)
ON CONFLICT ("slug") DO UPDATE SET "name" = EXCLUDED."name", "isActive" = true;

INSERT INTO "service_categories" ("id", "name", "slug", "parentId", "isActive")
SELECT gen_random_uuid()::text, v."name", v."slug", p."id", true
FROM (VALUES
    ('Web design', 'technology-web-design', 'technology'),
    ('Graphic design', 'technology-graphic-design', 'technology'),
    ('Digital marketing', 'technology-digital-marketing', 'technology'),
    ('Computer and phone repair', 'technology-computer-and-phone-repair', 'technology'),
    ('Wi-Fi and CCTV', 'technology-wifi-and-cctv', 'technology'),
    ('Music production', 'music-film-music-production', 'music-film'),
    ('Film making', 'music-film-film-making', 'music-film'),
    ('Video editing', 'technology-video-editing', 'music-film')
  ) AS v("name", "slug", "parent")
JOIN "service_categories" p ON p."slug" = v."parent"
ON CONFLICT ("slug") DO UPDATE SET "name" = EXCLUDED."name", "parentId" = EXCLUDED."parentId", "isActive" = true;

INSERT INTO "services" ("id", "categoryId", "name", "slug", "isActive")
SELECT gen_random_uuid()::text, c."id", v."name", trim(BOTH '-' FROM regexp_replace(lower(v."name"), '[^a-z0-9]+', '-', 'g')), true
FROM (VALUES
    ('technology-web-design', 'Website design'),
    ('technology-web-design', 'Online shop design'),
    ('technology-web-design', 'Website redesign'),
    ('technology-web-design', 'App screen design'),
    ('technology-graphic-design', 'Logo design'),
    ('technology-graphic-design', 'Poster and flyer design'),
    ('technology-graphic-design', 'Business card design'),
    ('technology-graphic-design', 'Wedding invitation design'),
    ('technology-graphic-design', 'Packaging design'),
    ('technology-digital-marketing', 'Social media management'),
    ('technology-digital-marketing', 'Online adverts'),
    ('technology-digital-marketing', 'Google search ranking'),
    ('technology-digital-marketing', 'Content writing'),
    ('technology-computer-and-phone-repair', 'Laptop and computer repair'),
    ('technology-computer-and-phone-repair', 'Phone repair'),
    ('technology-computer-and-phone-repair', 'Printer repair'),
    ('technology-computer-and-phone-repair', 'Data recovery'),
    ('technology-computer-and-phone-repair', 'Computer setup'),
    ('technology-wifi-and-cctv', 'Wi-Fi installation'),
    ('technology-wifi-and-cctv', 'CCTV camera installation'),
    ('technology-wifi-and-cctv', 'Office network setup'),
    ('technology-software-development', 'Business management system'),
    ('technology-software-development', 'Online payment setup'),
    ('technology-software-development', 'AI assistant setup'),
    ('events-mc-entertainment', 'Wedding band'),
    ('events-mc-entertainment', 'Gospel band'),
    ('events-mc-entertainment', 'Choir'),
    ('events-mc-entertainment', 'Traditional drummers'),
    ('events-mc-entertainment', 'Saxophone or guitar player'),
    ('music-film-music-production', 'Song recording'),
    ('music-film-music-production', 'Beat making'),
    ('music-film-music-production', 'Mixing and mastering'),
    ('music-film-music-production', 'Voice-over recording'),
    ('music-film-music-production', 'Jingle production'),
    ('music-film-film-making', 'Music video filming'),
    ('music-film-film-making', 'Wedding filming'),
    ('music-film-film-making', 'Advert filming'),
    ('music-film-film-making', 'Documentary filming'),
    ('music-film-film-making', 'Drone filming'),
    ('music-film-film-making', 'Live streaming'),
    ('technology-video-editing', 'Film editing'),
    ('technology-video-editing', 'Animation and motion graphics'),
    ('technology-video-editing', 'Subtitles')
  ) AS v("category", "name")
JOIN "service_categories" c ON c."slug" = v."category"
ON CONFLICT ("categoryId", "slug") DO UPDATE SET "name" = EXCLUDED."name", "isActive" = true;

-- An old required question would stop a quick sign-up.
UPDATE "category_attributes" a SET "isRequired" = false
FROM "service_categories" c
WHERE c."id" = a."categoryId" AND (c."slug" LIKE 'technology-%' OR c."slug" LIKE 'music-film-%');
