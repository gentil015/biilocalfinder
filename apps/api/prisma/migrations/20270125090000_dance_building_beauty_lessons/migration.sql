-- New kinds of work: dance and culture, carpentry, building, gardening, and the
-- groups "Beauty and fashion", "Lessons" and "Animals". Nothing is deleted.

INSERT INTO "service_categories" ("id", "name", "slug", "isActive")
VALUES
    (gen_random_uuid()::text, 'Beauty and fashion', 'beauty', true),
    (gen_random_uuid()::text, 'Lessons', 'lessons', true),
    (gen_random_uuid()::text, 'Animals', 'animals', true)
ON CONFLICT ("slug") DO UPDATE SET "name" = EXCLUDED."name", "parentId" = NULL, "isActive" = true;

INSERT INTO "service_categories" ("id", "name", "slug", "parentId", "isActive")
SELECT gen_random_uuid()::text, v."name", v."slug", p."id", true
FROM (VALUES
    ('Dance and culture', 'events-dance-and-culture', 'events'),
    ('Carpentry and furniture', 'home-services-carpentry', 'home-services'),
    ('Building and repairs', 'home-services-building', 'home-services'),
    ('Gardening', 'home-services-gardening', 'home-services'),
    ('Hair and barber', 'beauty-hair-and-barber', 'beauty'),
    ('Make-up and nails', 'beauty-makeup-and-nails', 'beauty'),
    ('Tailoring and clothes', 'beauty-tailoring-and-clothes', 'beauty'),
    ('School tutoring', 'lessons-school-tutoring', 'lessons'),
    ('Language lessons', 'lessons-languages', 'lessons'),
    ('Music and dance lessons', 'lessons-music-and-dance', 'lessons'),
    ('Veterinary care', 'animals-veterinary', 'animals')
  ) AS v("name", "slug", "parent")
JOIN "service_categories" p ON p."slug" = v."parent"
ON CONFLICT ("slug") DO UPDATE SET "name" = EXCLUDED."name", "parentId" = EXCLUDED."parentId", "isActive" = true;

-- These three move from "Live music and MC". Offers and requests keep them.
UPDATE "services" s
SET "categoryId" = dance."id", "isActive" = true
FROM "service_categories" dance, "service_categories" music
WHERE dance."slug" = 'events-dance-and-culture'
  AND music."slug" = 'events-mc-entertainment'
  AND s."categoryId" = music."id"
  AND s."slug" IN ('traditional-dance-group', 'traditional-drummers', 'inanga-player')
  AND NOT EXISTS (SELECT 1 FROM "services" x WHERE x."categoryId" = dance."id" AND x."slug" = s."slug");

INSERT INTO "services" ("id", "categoryId", "name", "slug", "isActive")
SELECT gen_random_uuid()::text, c."id", v."name", trim(BOTH '-' FROM regexp_replace(lower(v."name"), '[^a-z0-9]+', '-', 'g')), true
FROM (VALUES
    ('events-dance-and-culture', 'Intore dancers'),
    ('events-dance-and-culture', 'Traditional wedding dancers'),
    ('events-dance-and-culture', 'Modern dance group'),
    ('events-dance-and-culture', 'Dancers for a music video'),
    ('events-dance-and-culture', 'Dance choreography'),
    ('events-dance-and-culture', 'Traditional poet'),
    ('events-dance-and-culture', 'Family speaker for a traditional wedding'),
    ('events-dance-and-culture', 'Cultural show'),
    ('events-dance-and-culture', 'Traditional dance group'),
    ('events-dance-and-culture', 'Traditional drummers'),
    ('events-dance-and-culture', 'Inanga player'),
    ('home-services-carpentry', 'Furniture making'),
    ('home-services-carpentry', 'Furniture repair'),
    ('home-services-carpentry', 'Furniture assembly'),
    ('home-services-carpentry', 'Door and window fitting'),
    ('home-services-carpentry', 'Kitchen cabinet making'),
    ('home-services-carpentry', 'Wardrobe making'),
    ('home-services-carpentry', 'Bed making'),
    ('home-services-carpentry', 'Sofa making and repair'),
    ('home-services-carpentry', 'Wooden floor and ceiling fitting'),
    ('home-services-building', 'Bricklaying'),
    ('home-services-building', 'Tiling'),
    ('home-services-building', 'Plastering'),
    ('home-services-building', 'Roof installation'),
    ('home-services-building', 'Roof repair'),
    ('home-services-building', 'Paving'),
    ('home-services-building', 'Welding'),
    ('home-services-building', 'Metal gate and window making'),
    ('home-services-building', 'Aluminium and glass fitting'),
    ('home-services-building', 'Small house repairs'),
    ('home-services-gardening', 'Garden design'),
    ('home-services-gardening', 'Grass cutting'),
    ('home-services-gardening', 'Lawn planting'),
    ('home-services-gardening', 'Tree and hedge cutting'),
    ('home-services-gardening', 'Tree planting'),
    ('home-services-gardening', 'Flower planting'),
    ('home-services-gardening', 'Vegetable garden setup'),
    ('home-services-gardening', 'Regular garden care'),
    ('beauty-hair-and-barber', 'Hair braiding'),
    ('beauty-hair-and-barber', 'Men’s haircut'),
    ('beauty-hair-and-barber', 'Children’s haircut'),
    ('beauty-hair-and-barber', 'Women’s hair styling'),
    ('beauty-hair-and-barber', 'Bridal hair'),
    ('beauty-hair-and-barber', 'Dreadlocks'),
    ('beauty-hair-and-barber', 'Hair extensions and wigs'),
    ('beauty-hair-and-barber', 'Hair colouring'),
    ('beauty-hair-and-barber', 'Beard trimming'),
    ('beauty-makeup-and-nails', 'Bridal make-up'),
    ('beauty-makeup-and-nails', 'Event make-up'),
    ('beauty-makeup-and-nails', 'Manicure'),
    ('beauty-makeup-and-nails', 'Pedicure'),
    ('beauty-makeup-and-nails', 'Gel and artificial nails'),
    ('beauty-makeup-and-nails', 'Eyelash extensions'),
    ('beauty-makeup-and-nails', 'Eyebrow shaping'),
    ('beauty-makeup-and-nails', 'Henna'),
    ('beauty-tailoring-and-clothes', 'Dress making'),
    ('beauty-tailoring-and-clothes', 'Suit making'),
    ('beauty-tailoring-and-clothes', 'Wedding dress making'),
    ('beauty-tailoring-and-clothes', 'Mushanana making'),
    ('beauty-tailoring-and-clothes', 'Kitenge clothes making'),
    ('beauty-tailoring-and-clothes', 'Clothes repair'),
    ('beauty-tailoring-and-clothes', 'School and work uniforms'),
    ('beauty-tailoring-and-clothes', 'Wedding clothes hire'),
    ('beauty-tailoring-and-clothes', 'Traditional clothes hire'),
    ('beauty-tailoring-and-clothes', 'Curtain making'),
    ('lessons-school-tutoring', 'Primary school tutoring'),
    ('lessons-school-tutoring', 'Secondary school tutoring'),
    ('lessons-school-tutoring', 'Maths lessons'),
    ('lessons-school-tutoring', 'Science lessons'),
    ('lessons-school-tutoring', 'Exam preparation'),
    ('lessons-school-tutoring', 'Computer lessons'),
    ('lessons-school-tutoring', 'Coding lessons'),
    ('lessons-languages', 'English lessons'),
    ('lessons-languages', 'French lessons'),
    ('lessons-languages', 'Kinyarwanda lessons'),
    ('lessons-languages', 'Swahili lessons'),
    ('lessons-languages', 'German lessons'),
    ('lessons-languages', 'Chinese lessons'),
    ('lessons-languages', 'Sign language lessons'),
    ('lessons-music-and-dance', 'Guitar lessons'),
    ('lessons-music-and-dance', 'Piano lessons'),
    ('lessons-music-and-dance', 'Singing lessons'),
    ('lessons-music-and-dance', 'Drum lessons'),
    ('lessons-music-and-dance', 'Inanga lessons'),
    ('lessons-music-and-dance', 'Traditional dance lessons'),
    ('lessons-music-and-dance', 'Modern dance lessons'),
    ('animals-veterinary', 'Cow treatment'),
    ('animals-veterinary', 'Goat and sheep treatment'),
    ('animals-veterinary', 'Pig treatment'),
    ('animals-veterinary', 'Poultry treatment'),
    ('animals-veterinary', 'Rabbit treatment'),
    ('animals-veterinary', 'Dog and cat treatment'),
    ('animals-veterinary', 'Animal vaccination'),
    ('animals-veterinary', 'Deworming'),
    ('animals-veterinary', 'Artificial insemination'),
    ('animals-veterinary', 'Animal pregnancy check and birth help'),
    ('animals-veterinary', 'Hoof trimming'),
    ('animals-veterinary', 'Livestock farming advice')
  ) AS v("category", "name")
JOIN "service_categories" c ON c."slug" = v."category"
ON CONFLICT ("categoryId", "slug") DO UPDATE SET "isActive" = true;

INSERT INTO "services" ("id", "categoryId", "name", "slug", "isActive")
SELECT gen_random_uuid()::text, c."id", c."name" || ' (general)', 'general', true
FROM "service_categories" c
WHERE c."slug" IN ('events-dance-and-culture', 'home-services-carpentry', 'home-services-building', 'home-services-gardening', 'beauty-hair-and-barber', 'beauty-makeup-and-nails', 'beauty-tailoring-and-clothes', 'lessons-school-tutoring', 'lessons-languages', 'lessons-music-and-dance', 'animals-veterinary')
ON CONFLICT ("categoryId", "slug") DO UPDATE SET "isActive" = true;
