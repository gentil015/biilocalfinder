import { AttributeType, PrismaClient } from '@prisma/client';

/**
 * The marketplace taxonomy: broad parent categories, their leaf sub-categories,
 * and the concrete services a provider can turn into an offering.
 *
 * Kept in one place so the dev seed (prisma/seed.ts) and the production
 * taxonomy sync (prisma/seed-taxonomy.ts) can never drift apart. Everything
 * here is idempotent — re-running only upserts, never deletes, so existing
 * offerings and requests keep pointing at the same rows.
 */

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}

export interface AttributeSeed {
  name: string;
  type: AttributeType;
  isRequired?: boolean;
  isFilterable?: boolean;
  isSearchable?: boolean;
  options?: string[];
}

export interface ChildCategorySeed {
  name: string;
  /** Only when the slug does not follow from the name. */
  slug?: string;
  services: string[];
}

export interface ParentCategorySeed {
  name: string;
  slug: string;
  children: ChildCategorySeed[];
}

export const childSlugOf = (parent: ParentCategorySeed, child: ChildCategorySeed) => child.slug ?? `${parent.slug}-${slugify(child.name)}`;

export const CATEGORY_TREE: ParentCategorySeed[] = [
  {
    name: 'Home Services',
    slug: 'home-services',
    children: [
      {
        name: 'Cleaning',
        services: [
          'House cleaning', 'Office cleaning', 'Deep cleaning', 'Move-in/move-out cleaning',
          'Laundry and ironing',
          'Sofa and carpet cleaning',
          'Mattress cleaning',
          'Window cleaning',
          'Kitchen cleaning',
          'Cleaning after building work',
          'Cleaning after a party',
          'Water tank cleaning',
          'Yard cleaning',
        ],
      },
      {
        name: 'Plumbing',
        services: [
          'Pipe repair', 'Leak fixing', 'Toilet repair', 'Water heater installation',
          'Drain unblocking',
          'Tap and sink installation',
          'Toilet installation',
          'Shower and bathroom installation',
          'Pipe installation',
          'Water tank installation',
          'Water pump installation',
          'Water heater repair',
        ],
      },
      {
        name: 'Electrical',
        services: [
          'Wiring', 'Outlet repair', 'Lighting installation', 'Circuit breaker repair',
          'Power fault finding',
          'Socket and switch installation',
          'Outdoor and security lighting',
          'Ceiling fan installation',
          'Electric cooker connection',
          'Solar panel installation',
          'Battery backup installation',
          'Generator connection',
        ],
      },
      {
        name: 'Painting',
        services: [
          'Interior painting', 'Exterior painting', 'Wall preparation', 'Touch-up painting',
          'Ceiling painting',
          'Door and window painting',
          'Gate and metal painting',
          'Roof painting',
          'Office painting',
          'Decorative wall painting',
          'Wood varnishing',
          'Wallpaper installation',
        ],
      },
      {
        name: 'Carpentry and furniture',
        slug: 'home-services-carpentry',
        services: [
          'Furniture making',
          'Furniture repair',
          'Furniture assembly',
          'Door and window fitting',
          'Kitchen cabinet making',
          'Wardrobe making',
          'Bed making',
          'Sofa making and repair',
          'Wooden floor and ceiling fitting',
        ],
      },
      {
        name: 'Building and repairs',
        slug: 'home-services-building',
        services: [
          'Bricklaying',
          'Tiling',
          'Plastering',
          'Roof installation',
          'Roof repair',
          'Paving',
          'Welding',
          'Metal gate and window making',
          'Aluminium and glass fitting',
          'Small house repairs',
        ],
      },
      {
        name: 'Gardening',
        slug: 'home-services-gardening',
        services: [
          'Garden design',
          'Grass cutting',
          'Lawn planting',
          'Tree and hedge cutting',
          'Tree planting',
          'Flower planting',
          'Vegetable garden setup',
          'Regular garden care',
        ],
      },
    ],
  },
  {
    name: 'Events',
    slug: 'events',
    children: [
      {
        name: 'Event planning',
        services: [
          'Corporate event planning', 'Birthday party planning', 'Conference planning', 'Product launch planning',
          'Wedding planning',
          'Traditional wedding planning',
          'Graduation party planning',
          'Baby shower planning',
          'Concert planning',
          'Event ushers',
        ],
      },
      {
        name: 'Decoration',
        services: [
          'Event decoration', 'Balloon decoration', 'Floral decoration', 'Stage decoration',
          'Wedding decoration',
          'Traditional wedding decoration',
          'Birthday decoration',
          'Baby shower decoration',
          'Church decoration',
          'Table decoration',
          'Tent and chair hire',
        ],
      },
      {
        name: 'Catering',
        services: [
          'Event catering', 'Corporate catering', 'Wedding catering', 'Buffet catering',
          'Birthday cakes',
          'Wedding cakes',
          'Birthday catering',
          'Traditional food catering',
          'Barbecue catering',
          'Snacks and small bites',
          'Private chef at home',
          'Drinks and bar service',
          'Waiters for events',
        ],
      },
      {
        name: 'DJ',
        services: [
          'Wedding DJ', 'Party DJ', 'Corporate event DJ', 'Club DJ',
          'Birthday DJ',
          'Traditional wedding DJ',
          'School event DJ',
          'Sound system hire',
          'Stage lighting hire',
          'Karaoke',
        ],
      },
      {
        name: 'Photography',
        services: [
          'Event photography', 'Portrait photography', 'Product photography', 'Wedding photography',
          'Family photography',
          'Birthday photography',
          'Graduation photography',
          'Baby and pregnancy photography',
          'Passport and ID photos',
          'Corporate photography',
          'House and property photography',
          'Food photography',
          'Photo editing',
          'Photo printing',
        ],
      },
      {
        name: 'Live music and MC',
        slug: 'events-mc-entertainment',
        services: [
          'Live band', 'Wedding MC', 'Event MC', 'Singer', 'Wedding band', 'Gospel band', 'Choir', 'Saxophone or guitar player',
          'Traditional wedding MC',
          'Birthday MC',
          'Wedding singer',
          'Piano or keyboard player',
          'Violin player',
          'Comedian',
        ],
      },
      {
        name: 'Dance and culture',
        slug: 'events-dance-and-culture',
        services: [
          'Traditional dance group',
          'Traditional drummers',
          'Intore dancers',
          'Traditional wedding dancers',
          'Modern dance group',
          'Dancers for a music video',
          'Dance choreography',
          'Traditional poet',
          'Family speaker for a traditional wedding',
          'Cultural show',
          'Inanga player',
        ],
      },
    ],
  },
  {
    name: 'Technology',
    slug: 'technology',
    children: [
      {
        name: 'Software engineering',
        slug: 'technology-software-development',
        services: [
          'Website development',
          'Mobile app development',
          'Custom software development',
          'Website maintenance',
          'Business management system',
          'Online payment setup',
          'AI assistant setup',
          // Offered by providers from before; without them a sync would close their offers.
          'Software development',
          'API development',
          'Cross-platform app development',
          'School management system',
          'Stock and sales system',
          'Booking system',
          'App maintenance',
          'USSD and SMS system',
          'Database setup',
        ],
      },
      {
        name: 'Web design',
        services: [
          'Website design', 'Online shop design', 'Website redesign', 'App screen design',
          'One-page website design',
          'Portfolio website design',
          'Hotel and restaurant website design',
          'School and NGO website design',
          'Blog website design',
        ],
      },
      {
        name: 'Graphic design',
        services: [
          'Logo design', 'Poster and flyer design', 'Business card design', 'Wedding invitation design', 'Packaging design',
          'Brand identity design',
          'Social media post design',
          'Banner and signboard design',
          'T-shirt design',
          'Menu design',
          'Book and magazine design',
          'Certificate design',
          'Presentation design',
        ],
      },
      {
        name: 'Digital marketing',
        services: [
          'Social media management', 'Online adverts', 'Google search ranking', 'Content writing',
          'Facebook and Instagram adverts',
          'YouTube and TikTok management',
          'Google Maps business page',
          'WhatsApp Business setup',
          'SMS and email marketing',
          'Marketing plan',
        ],
      },
      {
        name: 'Computer and phone repair',
        services: [
          'Laptop and computer repair', 'Phone repair', 'Printer repair', 'Data recovery', 'Computer setup',
          'Phone screen replacement',
          'Phone battery replacement',
          'Laptop screen and keyboard replacement',
          'Tablet repair',
          'Virus removal',
          'Windows and Office installation',
          'Game console repair',
        ],
      },
      {
        name: 'Wi-Fi and CCTV',
        slug: 'technology-wifi-and-cctv',
        services: [
          'Wi-Fi installation', 'CCTV camera installation', 'Office network setup',
          'Wi-Fi repair',
          'CCTV camera repair',
          'Network cabling',
          'Alarm installation',
          'Door access system',
          'Video doorbell installation',
          'TV and decoder installation',
        ],
      },
    ],
  },
  {
    name: 'Music and film',
    slug: 'music-film',
    children: [
      {
        name: 'Music production',
        services: [
          'Song recording', 'Beat making', 'Mixing and mastering', 'Voice-over recording', 'Jingle production',
          'Songwriting',
          'Podcast recording',
          'Choir recording',
          'Radio advert recording',
          'Online music release',
        ],
      },
      {
        name: 'Film making',
        services: [
          'Music video filming', 'Wedding filming', 'Advert filming', 'Documentary filming', 'Drone filming', 'Live streaming',
          'Event filming',
          'Birthday filming',
          'Company video filming',
          'Interview filming',
          'Short film making',
          'Church service filming',
        ],
      },
      {
        name: 'Video editing',
        slug: 'technology-video-editing',
        services: [
          'Video editing', 'Wedding video editing', 'Music video editing', 'Social media video editing', 'Film editing', 'Animation and motion graphics', 'Subtitles',
          'YouTube video editing',
          'Advert video editing',
          'Event video editing',
          'Photo slideshow video',
          'Video colour correction',
          'Podcast editing',
        ],
      },
    ],
  },
  {
    name: 'Business services',
    slug: 'business',
    children: [
      {
        name: 'Business advice',
        services: [
          'Business advice', 'Business plan writing', 'Business registration help', 'Project proposal writing', 'Market research', 'HR and staff advice', 'Staff training',
          'Loan application help',
          'Tender document preparation',
          'NGO registration help',
          'Farming business advice',
          'CV and job letter writing',
          'Document translation',
        ],
      },
      {
        name: 'Accounting and tax',
        services: [
          'Bookkeeping', 'Tax declaration', 'Financial reports', 'Audit preparation', 'Payroll', 'Budget and money advice',
          'VAT and EBM help',
          'Tax registration help',
          'Staff social security declaration',
          'Year-end accounts',
          'Stock counting',
          'Accounting software setup',
        ],
      },
    ],
  },
  {
    name: 'Beauty and fashion',
    slug: 'beauty',
    children: [
      {
        name: 'Hair and barber',
        slug: 'beauty-hair-and-barber',
        services: [
          'Hair braiding',
          'Men’s haircut',
          'Children’s haircut',
          'Women’s hair styling',
          'Bridal hair',
          'Dreadlocks',
          'Hair extensions and wigs',
          'Hair colouring',
          'Beard trimming',
        ],
      },
      {
        name: 'Make-up and nails',
        slug: 'beauty-makeup-and-nails',
        services: [
          'Bridal make-up',
          'Event make-up',
          'Manicure',
          'Pedicure',
          'Gel and artificial nails',
          'Eyelash extensions',
          'Eyebrow shaping',
          'Henna',
        ],
      },
      {
        name: 'Tailoring and clothes',
        slug: 'beauty-tailoring-and-clothes',
        services: [
          'Dress making',
          'Suit making',
          'Wedding dress making',
          'Mushanana making',
          'Kitenge clothes making',
          'Clothes repair',
          'School and work uniforms',
          'Wedding clothes hire',
          'Traditional clothes hire',
          'Curtain making',
        ],
      },
    ],
  },
  {
    name: 'Lessons',
    slug: 'lessons',
    children: [
      {
        name: 'School tutoring',
        slug: 'lessons-school-tutoring',
        services: [
          'Primary school tutoring',
          'Secondary school tutoring',
          'Maths lessons',
          'Science lessons',
          'Exam preparation',
          'Computer lessons',
          'Coding lessons',
        ],
      },
      {
        name: 'Language lessons',
        slug: 'lessons-languages',
        services: [
          'English lessons',
          'French lessons',
          'Kinyarwanda lessons',
          'Swahili lessons',
          'German lessons',
          'Chinese lessons',
          'Sign language lessons',
        ],
      },
      {
        name: 'Music and dance lessons',
        slug: 'lessons-music-and-dance',
        services: [
          'Guitar lessons',
          'Piano lessons',
          'Singing lessons',
          'Drum lessons',
          'Inanga lessons',
          'Traditional dance lessons',
          'Modern dance lessons',
        ],
      },
    ],
  },
  {
    name: 'Animals',
    slug: 'animals',
    children: [
      {
        name: 'Veterinary care',
        slug: 'animals-veterinary',
        services: [
          'Cow treatment',
          'Goat and sheep treatment',
          'Pig treatment',
          'Poultry treatment',
          'Rabbit treatment',
          'Dog and cat treatment',
          'Animal vaccination',
          'Deworming',
          'Artificial insemination',
          'Animal pregnancy check and birth help',
          'Hoof trimming',
          'Livestock farming advice',
        ],
      },
    ],
  },
  {
    name: 'Transport',
    slug: 'transport',
    children: [
      {
        name: 'Drivers',
        slug: 'transport-drivers',
        services: [
          'Driver for your car',
          'Driver for one day',
          'Driver every month',
          'Driver for a long trip',
          'Driver to take you home at night',
          'School run driver',
          'Car with a driver',
          'Wedding car with a driver',
          'Airport pick-up',
          'Tour driver',
          'Truck driver',
          'Driving lessons',
        ],
      },
    ],
  },
];

/**
 * Category-specific form fields, keyed by the leaf category's full slug so a
 * shared display name in two parents can never attach attributes to the wrong
 * branch. New categories work without entries here; they simply use the common
 * title/description/price/duration fields.
 */
export const CATEGORY_ATTRIBUTES: Record<string, AttributeSeed[]> = {
  'home-services-plumbing': [
    { name: 'Service Type', type: 'SELECT', isRequired: true, isFilterable: true, options: ['Residential', 'Commercial', 'Industrial'] },
    { name: 'Emergency Service', type: 'BOOLEAN', isFilterable: true },
  ],
  'home-services-electrical': [
    { name: 'Voltage Type', type: 'SELECT', isRequired: true, isFilterable: true, options: ['110V', '220V', 'Both'] },
    { name: 'Emergency Service', type: 'BOOLEAN', isFilterable: true },
  ],
  'home-services-cleaning': [
    { name: 'Property Type', type: 'SELECT', isRequired: true, isFilterable: true, options: ['House', 'Apartment', 'Office', 'Commercial'] },
    { name: 'Number of Rooms', type: 'NUMBER', isFilterable: true },
  ],
  'home-services-painting': [
    { name: 'Surface Type', type: 'SELECT', isFilterable: true, options: ['Interior Wall', 'Exterior Wall', 'Ceiling', 'Wood', 'Metal'] },
    { name: 'Paint Provided', type: 'BOOLEAN' },
  ],
  'events-event-planning': [
    { name: 'Event Type', type: 'SELECT', isRequired: true, isFilterable: true, options: ['Wedding', 'Corporate', 'Birthday', 'Conference', 'Concert'] },
    { name: 'Guest Count', type: 'NUMBER', isFilterable: true },
  ],
  'events-decoration': [
    { name: 'Event Type', type: 'SELECT', isFilterable: true, options: ['Wedding', 'Corporate', 'Birthday', 'Baby Shower', 'Other'] },
    { name: 'Theme', type: 'TEXT', isSearchable: true },
  ],
  'events-catering': [
    { name: 'Cuisine Type', type: 'SELECT', isFilterable: true, options: ['Local', 'Continental', 'Asian', 'Mixed'] },
    { name: 'Guest Count', type: 'NUMBER', isFilterable: true },
  ],
  'events-dj': [
    { name: 'Event Type', type: 'SELECT', isFilterable: true, options: ['Wedding', 'Party', 'Club', 'Corporate'] },
    { name: 'Equipment Included', type: 'BOOLEAN', isFilterable: true },
  ],
  'events-photography': [
    { name: 'Camera Brand', type: 'SELECT', isFilterable: true, options: ['Canon', 'Sony', 'Nikon', 'Fujifilm', 'Other'] },
    { name: 'Drone Available', type: 'BOOLEAN', isFilterable: true },
    { name: 'Editing Included', type: 'BOOLEAN', isFilterable: true },
  ],
};

export async function seedTaxonomy(prisma: PrismaClient) {
  console.log('Seeding category taxonomy...');

  for (const parent of CATEGORY_TREE) {
    const parentCategory = await prisma.serviceCategory.upsert({
      where: { slug: parent.slug },
      update: { name: parent.name, isActive: true },
      create: {
        name: parent.name,
        slug: parent.slug,
        isActive: true,
      },
    });

    for (const child of parent.children) {
      const childSlug = childSlugOf(parent, child);
      const subcategory = await prisma.serviceCategory.upsert({
        where: { slug: childSlug },
        update: {
          name: child.name,
          isActive: true,
          parentId: parentCategory.id,
        },
        create: {
          name: child.name,
          slug: childSlug,
          parentId: parentCategory.id,
          isActive: true,
        },
      });

      const desiredSlugs = new Set();
      // First a general one, for providers who choose exact services later
      // (see src/common/general-service.ts).
      for (const serviceName of [`${child.name} (general)`, ...child.services]) {
        const serviceSlug = serviceName.endsWith(' (general)') ? 'general' : slugify(serviceName);
        desiredSlugs.add(serviceSlug);
        await prisma.service.upsert({
          where: { categoryId_slug: { categoryId: subcategory.id, slug: serviceSlug } },
          update: { name: serviceName, isActive: true },
          create: { name: serviceName, slug: serviceSlug, categoryId: subcategory.id, isActive: true },
        });
      }

      const existing = await prisma.service.findMany({
        where: { categoryId: subcategory.id },
        select: { id: true, slug: true },
      });
      const stale = existing.filter((service) => !desiredSlugs.has(service.slug));
      if (stale.length > 0) {
        const staleIds = stale.map((service) => service.id);
        const [offeringRefs, requestRefs] = await Promise.all([
          prisma.serviceOffering.count({ where: { serviceId: { in: staleIds } } }),
          prisma.serviceRequest.count({ where: { serviceId: { in: staleIds } } }),
        ]);

        if (offeringRefs === 0 && requestRefs === 0) {
          await prisma.service.deleteMany({ where: { id: { in: staleIds } } });
          console.log(`  Pruned ${stale.length} stale service(s) from ${childSlug}`);
        } else {
          await prisma.service.updateMany({ where: { id: { in: staleIds } }, data: { isActive: false } });
          console.log(
            `  Deactivated ${stale.length} stale service(s) in ${childSlug} (${offeringRefs} offering refs, ${requestRefs} request refs)`,
          );
        }
      }

      const attrs = CATEGORY_ATTRIBUTES[childSlug] ?? [];
      const existingAttrs = await prisma.categoryAttribute.findMany({
        where: { categoryId: subcategory.id },
        select: { id: true, name: true },
      });
      const attrNames = new Set(attrs.map((attr) => attr.name));
      const staleAttrIds = existingAttrs.filter((attr) => !attrNames.has(attr.name)).map((attr) => attr.id);
      if (staleAttrIds.length > 0) {
        await prisma.categoryAttribute.deleteMany({ where: { id: { in: staleAttrIds } } });
      }

      for (const attr of attrs) {
        const attrSlug = slugify(attr.name);
        await prisma.categoryAttribute.upsert({
          where: { categoryId_slug: { categoryId: subcategory.id, slug: attrSlug } },
          update: {
            type: attr.type,
            isRequired: attr.isRequired ?? false,
            isFilterable: attr.isFilterable ?? false,
            isSearchable: attr.isSearchable ?? false,
            options: attr.options ?? [],
          },
          create: {
            categoryId: subcategory.id,
            name: attr.name,
            slug: attrSlug,
            type: attr.type,
            isRequired: attr.isRequired ?? false,
            isFilterable: attr.isFilterable ?? false,
            isSearchable: attr.isSearchable ?? false,
            options: attr.options ?? [],
          },
        });
      }
    }
  }

  const desiredParentSlugs = CATEGORY_TREE.map((parent) => parent.slug);
  const desiredChildSlugs: string[] = [];
  for (const parent of CATEGORY_TREE) {
    for (const child of parent.children) desiredChildSlugs.push(childSlugOf(parent, child));
  }

  await prisma.serviceCategory.updateMany({
    where: { parentId: { not: null }, slug: { notIn: desiredChildSlugs } },
    data: { isActive: false },
  });
  await prisma.serviceCategory.updateMany({
    where: { parentId: null, slug: { notIn: desiredParentSlugs } },
    data: { isActive: false },
  });
  await prisma.service.updateMany({
    where: { category: { slug: { notIn: desiredChildSlugs } } },
    data: { isActive: false },
  });

  console.log(`Category taxonomy seeded. Active categories limited to: ${[...desiredParentSlugs, ...desiredChildSlugs].join(', ')}`);
}
