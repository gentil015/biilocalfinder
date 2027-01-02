/**
 * The marketplace is intentionally limited to these core categories.
 * Keep this list in sync with prisma/taxonomy.ts.
 */
export const ALLOWED_PARENT_CATEGORY_SLUGS = new Set(['home-services', 'events', 'technology', 'music-film', 'business', 'beauty', 'lessons', 'animals', 'transport']);

export const ALLOWED_LEAF_CATEGORY_SLUGS = new Set([
  'home-services-cleaning',
  'home-services-plumbing',
  'home-services-electrical',
  'home-services-painting',
  'events-event-planning',
  'events-decoration',
  'events-catering',
  'events-dj',
  'events-photography',
  'events-mc-entertainment',
  'technology-software-development',
  'technology-web-design',
  'technology-graphic-design',
  'technology-digital-marketing',
  'technology-computer-and-phone-repair',
  'technology-wifi-and-cctv',
  // Filed under "Music and film"; it keeps its old slug.
  'technology-video-editing',
  'music-film-music-production',
  'music-film-film-making',
  'business-business-advice',
  'business-accounting-and-tax',
  'events-dance-and-culture',
  'home-services-carpentry',
  'home-services-building',
  'home-services-gardening',
  'beauty-hair-and-barber',
  'beauty-makeup-and-nails',
  'beauty-tailoring-and-clothes',
  'lessons-school-tutoring',
  'lessons-languages',
  'lessons-music-and-dance',
  'animals-veterinary',
  'transport-drivers',
]);

export const ALLOWED_CATEGORY_SLUGS = new Set([
  ...ALLOWED_PARENT_CATEGORY_SLUGS,
  ...ALLOWED_LEAF_CATEGORY_SLUGS,
]);

export function isAllowedCategorySlug(slug: string | null | undefined): boolean {
  return !!slug && ALLOWED_CATEGORY_SLUGS.has(slug);
}

export function isAllowedLeafCategorySlug(slug: string | null | undefined): boolean {
  return !!slug && ALLOWED_LEAF_CATEGORY_SLUGS.has(slug);
}
