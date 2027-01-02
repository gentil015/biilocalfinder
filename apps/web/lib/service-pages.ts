import type { CategoryNode } from '@/lib/categories';

/**
 * One public page per service, at /categories/<slug>. The slug is the API's
 * category slug without its group, so `events-photography` is `photography`.
 * All words but `metaTitle` go through the locale catalogs.
 */
export type ServicePage = {
  slug: string;
  /** The category's own slug in the API. */
  category: string;
  /** The category's name, for links. */
  name: string;
  title: string;
  /** What people type into a search engine. */
  metaTitle: { en: string; rw: string };
  intro: string;
  ask: string[];
};

const ASK_ALL = 'Which day can you come, and how long will it take?';

export const SERVICE_PAGES: ServicePage[] = [
  {
    slug: 'cleaning',
    category: 'home-services-cleaning',
    name: 'Cleaning',
    title: 'Cleaners in Rwanda',
    metaTitle: {
      en: 'Cleaners in Rwanda: home and office cleaning',
      rw: 'Abakora isuku mu Rwanda: mu rugo no mu biro',
    },
    intro: 'Find someone to clean your home, office or shop, once or every week. Say how many rooms there are and get a price first.',
    ask: ['Do you bring your own products and tools?', 'Is the price for the whole job or for each hour?', ASK_ALL],
  },
  {
    slug: 'plumbing',
    category: 'home-services-plumbing',
    name: 'Plumbing',
    title: 'Plumbers in Rwanda',
    metaTitle: {
      en: 'Plumbers in Rwanda: leaks, taps, toilets and water tanks',
      rw: 'Abakora amazi (plombier) mu Rwanda: robine, ubwiherero, ibigega',
    },
    intro: 'Find a plumber for a leaking tap, a blocked drain, a toilet, a water tank or new pipes. A photo of the problem helps them give a better price.',
    ask: ['Is the price with the parts or without them?', 'What happens if the leak comes back?', ASK_ALL],
  },
  {
    slug: 'electrical',
    category: 'home-services-electrical',
    name: 'Electrical',
    title: 'Electricians in Rwanda',
    metaTitle: {
      en: 'Electricians in Rwanda: wiring, repairs and installation',
      rw: 'Abakora amashanyarazi mu Rwanda: insinga, gusana no gushyiraho',
    },
    intro: 'Find an electrician for new wiring, sockets, lights, a breaker that keeps going off or a new installation at home or at work.',
    ask: ['Do you have a licence for this kind of work?', 'Is the price with the materials or without them?', ASK_ALL],
  },
  {
    slug: 'painting',
    category: 'home-services-painting',
    name: 'Painting',
    title: 'Painters in Rwanda',
    metaTitle: {
      en: 'House painters in Rwanda: inside and outside',
      rw: 'Abasiga amarangi mu Rwanda: imbere n’inyuma y’inzu',
    },
    intro: 'Find a painter for one room, a whole house or an office, inside or outside. Give the number of rooms and the colours you want.',
    ask: ['Is the paint in the price, and which brand is it?', 'How many coats will you put on?', ASK_ALL],
  },
  {
    slug: 'photography',
    category: 'events-photography',
    name: 'Photography',
    title: 'Photographers in Rwanda',
    metaTitle: {
      en: 'Photographers in Rwanda: weddings, events and portraits',
      rw: 'Abafotora mu Rwanda: ubukwe, ibirori n’amafoto y’umuntu',
    },
    intro: 'Find a photographer for a wedding, a birthday, a company event or portraits. Look at their pictures and prices before you write to them.',
    ask: ['How many edited photos will I get, and when?', 'Is travel in the price?', 'Are you free on my date?'],
  },
  {
    slug: 'dance-and-culture',
    category: 'events-dance-and-culture',
    name: 'Dance and culture',
    title: 'Traditional dancers and culture in Rwanda',
    metaTitle: {
      en: 'Traditional dancers in Rwanda: Intore, drummers and dance groups',
      rw: 'Ababyinnyi gakondo mu Rwanda: Intore, abakaraza n’amatorero',
    },
    intro: 'Find Intore dancers, drummers or a modern dance group for a wedding or another event. Say the date, the place and how many dancers you want.',
    ask: ['How many dancers and drummers will come?', 'Are the costumes and transport in the price?', 'Can I see a video of your dances?'],
  },
  {
    slug: 'event-planning',
    category: 'events-event-planning',
    name: 'Event planning',
    title: 'Event planners in Rwanda',
    metaTitle: {
      en: 'Event planners in Rwanda: weddings, parties and conferences',
      rw: 'Abategura ibirori mu Rwanda: ubukwe, iminsi mikuru n’inama',
    },
    intro: 'Find someone to plan a wedding, a party or a conference. Say the date, the number of guests and your budget.',
    ask: ['Which parts of the event do you take care of?', 'Will you be there on the day?', 'Are you free on my date?'],
  },
  {
    slug: 'catering',
    category: 'events-catering',
    name: 'Catering',
    title: 'Caterers in Rwanda',
    metaTitle: {
      en: 'Caterers in Rwanda: food for weddings, parties and offices',
      rw: 'Abategura amafunguro y’ubukwe n’ibirori mu Rwanda',
    },
    intro: 'Find a caterer for a wedding, a party or a meeting. Say how many people will eat and what they like.',
    ask: ['What is the price for each person?', 'Are plates, drinks and serving in the price?', 'Are you free on my date?'],
  },
  {
    slug: 'dj',
    category: 'events-dj',
    name: 'DJ',
    title: 'DJs in Rwanda',
    metaTitle: {
      en: 'DJs in Rwanda for weddings, parties and events',
      rw: 'Aba DJ mu Rwanda b’ubukwe n’ibirori',
    },
    intro: 'Find a DJ for a wedding, a birthday or a company party. Say what music you like and how long the party is.',
    ask: ['Do you bring the sound system and lights?', 'How many hours are in the price?', 'Are you free on my date?'],
  },
  {
    slug: 'live-music-and-mc',
    category: 'events-mc-entertainment',
    name: 'Live music and MC',
    title: 'Live bands and MCs in Rwanda',
    metaTitle: {
      en: 'Live bands, singers and MCs in Rwanda for weddings and events',
      rw: 'Abacuranzi, abaririmbyi na MC b’ubukwe mu Rwanda',
    },
    intro: 'Find a band, a singer or an MC for a wedding or another event. Say the date, the place and how long you need them.',
    ask: ['Can I see a video of you at an event?', 'Do you bring the instruments and the sound system?', 'How many hours are in the price?'],
  },
  {
    slug: 'decoration',
    category: 'events-decoration',
    name: 'Decoration',
    title: 'Event decorators in Rwanda',
    metaTitle: {
      en: 'Event decorators in Rwanda: weddings, birthdays and parties',
      rw: 'Abataka ubukwe n’ibirori mu Rwanda',
    },
    intro: 'Find someone to decorate a wedding, a birthday or a hall. A picture of the style you like helps them give a price.',
    ask: ['Do you bring the flowers, chairs and tables?', 'Who takes everything down after the event?', 'Are you free on my date?'],
  },
  {
    slug: 'software-engineering',
    category: 'technology-software-development',
    name: 'Software engineering',
    title: 'Software engineers in Rwanda',
    metaTitle: {
      en: 'Software engineers in Rwanda: websites, apps and systems',
      rw: 'Abakora porogaramu n’imbuga za interineti mu Rwanda',
    },
    intro: 'Find someone to build a website, a phone app or a system for your business, or to repair one you have. Say what it must do and who will use it.',
    ask: ['Can I see something you built before?', 'Who owns the code and the passwords at the end?', 'What does it cost each year after it is finished?'],
  },
  {
    slug: 'web-design',
    category: 'technology-web-design',
    name: 'Web design',
    title: 'Web designers in Rwanda',
    metaTitle: {
      en: 'Web designers in Rwanda: websites and online shops',
      rw: 'Abakora imbuga za interineti mu Rwanda',
    },
    intro: 'Find someone to design a website or an online shop that looks good and is easy to use. Say what you sell and show a website you like.',
    ask: ['Can I see websites you designed?', 'Will it work well on a phone?', 'Can I change the words and pictures myself?'],
  },
  {
    slug: 'graphic-design',
    category: 'technology-graphic-design',
    name: 'Graphic design',
    title: 'Graphic designers in Rwanda',
    metaTitle: {
      en: 'Graphic designers in Rwanda: logos, posters and invitations',
      rw: 'Abakora logo, ibyapa n’ubutumire mu Rwanda',
    },
    intro: 'Find someone to design a logo, a poster, a wedding invitation or a package. Say where you will use it and which colours you like.',
    ask: ['Can I see designs you made?', 'How many times can I ask for changes?', 'Which files will I get at the end?'],
  },
  {
    slug: 'digital-marketing',
    category: 'technology-digital-marketing',
    name: 'Digital marketing',
    title: 'Digital marketers in Rwanda',
    metaTitle: {
      en: 'Digital marketing in Rwanda: social media and online adverts',
      rw: 'Kwamamaza kuri interineti mu Rwanda',
    },
    intro: 'Find someone to run your social media pages, make online adverts or help people find you on Google. Say what you sell and how much you can spend each month.',
    ask: ['Can I see pages or adverts you worked on?', 'How will you show me the results?', 'Is the money for the adverts in your price?'],
  },
  {
    slug: 'computer-and-phone-repair',
    category: 'technology-computer-and-phone-repair',
    name: 'Computer and phone repair',
    title: 'Computer and phone repair in Rwanda',
    metaTitle: {
      en: 'Laptop, computer and phone repair in Rwanda',
      rw: 'Gusana mudasobwa na telefoni mu Rwanda',
    },
    intro: 'Find someone to repair a laptop, a phone or a printer, or to get lost files back. Say the make, the model and what is wrong.',
    ask: ['What do you charge to look at it?', 'Will my photos and files be safe?', 'Is there a guarantee on the parts?'],
  },
  {
    slug: 'wifi-and-cctv',
    category: 'technology-wifi-and-cctv',
    name: 'Wi-Fi and CCTV',
    title: 'Wi-Fi and CCTV installers in Rwanda',
    metaTitle: {
      en: 'Wi-Fi and CCTV camera installation in Rwanda',
      rw: 'Gushyiraho Wi-Fi na kamera z’umutekano mu Rwanda',
    },
    intro: 'Find someone to install Wi-Fi or security cameras at home or at work. Say how many rooms you have and which places the cameras must see.',
    ask: ['Are the cameras and cables in the price?', 'Can I watch the cameras on my phone?', 'Who comes if it stops working?'],
  },
  {
    slug: 'music-production',
    category: 'music-film-music-production',
    name: 'Music production',
    title: 'Music producers in Rwanda',
    metaTitle: {
      en: 'Music producers and recording studios in Rwanda',
      rw: 'Abatunganya umuziki na sitidiyo mu Rwanda',
    },
    intro: 'Find a studio or a producer to record a song, make a beat or finish your sound. Say what kind of music it is and send a song you like.',
    ask: ['Can I listen to songs you produced?', 'How many hours in the studio are in the price?', 'Who owns the beat and the song at the end?'],
  },
  {
    slug: 'film-making',
    category: 'music-film-film-making',
    name: 'Film making',
    title: 'Film makers in Rwanda',
    metaTitle: {
      en: 'Film makers in Rwanda: music videos, weddings and adverts',
      rw: 'Abakora filime na videwo mu Rwanda',
    },
    intro: 'Find someone to film a music video, a wedding, an advert or a documentary. Say the date, the place and how long the film must be.',
    ask: ['Can I see films you made?', 'Is the editing in the price?', 'Do you have a permit to fly a drone?'],
  },
  {
    slug: 'video-editing',
    category: 'technology-video-editing',
    name: 'Video editing',
    title: 'Video editors in Rwanda',
    metaTitle: {
      en: 'Video editors in Rwanda for weddings, music and social media',
      rw: 'Abatunganya videwo mu Rwanda',
    },
    intro: 'Find someone to turn your recordings into a finished video. Say how long the video must be and where people will watch it.',
    ask: ['Can I see videos you edited before?', 'How many times can I ask for changes?', 'When will the video be ready?'],
  },
  {
    slug: 'business-advice',
    category: 'business-business-advice',
    name: 'Business advice',
    title: 'Business advisors in Rwanda',
    metaTitle: {
      en: 'Business advisors in Rwanda: plans, registration and training',
      rw: 'Abajyanama mu by’ubucuruzi mu Rwanda',
    },
    intro: 'Find someone to write a business plan, help you register a company or advise you as you grow. Say what your business does and what you need.',
    ask: ['Which businesses like mine have you helped?', 'What will I have in my hands at the end?', 'Will you keep my information private?'],
  },
  {
    slug: 'accounting-and-tax',
    category: 'business-accounting-and-tax',
    name: 'Accounting and tax',
    title: 'Accountants in Rwanda',
    metaTitle: {
      en: 'Accountants in Rwanda: bookkeeping, tax and payroll',
      rw: 'Abacungamari mu Rwanda: ibaruramari n’imisoro',
    },
    intro: 'Find someone to keep your books, declare your taxes or pay your staff correctly. Say how big your business is and which months are not done yet.',
    ask: ['Are you a certified accountant?', 'What does it cost each month?', 'Who answers if the tax office has a question?'],
  },
  {
    slug: 'carpentry',
    category: 'home-services-carpentry',
    name: 'Carpentry and furniture',
    title: 'Carpenters in Rwanda',
    metaTitle: {
      en: 'Carpenters in Rwanda: furniture, doors and cupboards',
      rw: 'Ababaji mu Rwanda: intebe, inzugi n’utubati',
    },
    intro: 'Find a carpenter to make or repair furniture, doors and cupboards. Send the size and a picture of the style you like.',
    ask: ['Which wood do you use?', 'Are the wood and the delivery in the price?', 'Can I see furniture you made?'],
  },
  {
    slug: 'building-and-repairs',
    category: 'home-services-building',
    name: 'Building and repairs',
    title: 'Builders in Rwanda',
    metaTitle: {
      en: 'Builders in Rwanda: tiles, roofs, welding and repairs',
      rw: 'Abubatsi mu Rwanda: amakaro, igisenge, gusudira no gusana',
    },
    intro: 'Find someone to build a wall, lay tiles, fix a roof or weld a gate. Send photos and the size, so they can give a price.',
    ask: ['Who buys the materials?', 'How many people will work, and for how many days?', 'Can I see work like mine that you finished?'],
  },
  {
    slug: 'gardening',
    category: 'home-services-gardening',
    name: 'Gardening',
    title: 'Gardeners in Rwanda',
    metaTitle: {
      en: 'Gardeners in Rwanda: grass, lawns and garden design',
      rw: 'Abita ku busitani mu Rwanda: gukata ibyatsi no gutera indabo',
    },
    intro: 'Find someone to cut the grass, plant a lawn or make a new garden. Say how big the garden is and send a photo.',
    ask: ['Do you bring your own tools?', 'Are the plants in the price?', 'Can you come every month?'],
  },
  {
    slug: 'hair-and-barber',
    category: 'beauty-hair-and-barber',
    name: 'Hair and barber',
    title: 'Hairdressers and barbers in Rwanda',
    metaTitle: {
      en: 'Hairdressers and barbers in Rwanda: braids, haircuts and bridal hair',
      rw: 'Abasuka n’abogosha mu Rwanda: gusuka, kogosha n’umusatsi w’abageni',
    },
    intro: 'Find someone for braids, a haircut or wedding hair. Send a picture of the style you want and say if they must come to you.',
    ask: ['Can you come to my home?', 'Is the hair in the price?', 'How long does this style take?'],
  },
  {
    slug: 'make-up-and-nails',
    category: 'beauty-makeup-and-nails',
    name: 'Make-up and nails',
    title: 'Make-up artists and nail care in Rwanda',
    metaTitle: {
      en: 'Make-up artists and nails in Rwanda for weddings and parties',
      rw: 'Abasiga ibirungo n’inzara mu Rwanda: ubukwe n’ibirori',
    },
    intro: 'Find someone to do your make-up or nails for a wedding, a party or any day. Say the day, the time and how many people.',
    ask: ['Can we do a test before the day?', 'Which products do you use?', 'Do you clean your tools between clients?'],
  },
  {
    slug: 'tailoring-and-clothes',
    category: 'beauty-tailoring-and-clothes',
    name: 'Tailoring and clothes',
    title: 'Tailors in Rwanda',
    metaTitle: {
      en: 'Tailors in Rwanda: dresses, suits, mushanana and wedding clothes',
      rw: 'Abadozi mu Rwanda: amakanzu, amakositimu n’imishanana',
    },
    intro: 'Find a tailor for a dress, a suit or a mushanana, or hire clothes for a wedding. Send a picture of the style and the day you need it.',
    ask: ['Is the fabric in the price?', 'When can I try it on?', 'What if it does not fit me?'],
  },
  {
    slug: 'school-tutoring',
    category: 'lessons-school-tutoring',
    name: 'School tutoring',
    title: 'Tutors in Rwanda',
    metaTitle: {
      en: 'Tutors in Rwanda: maths, science and exam preparation',
      rw: 'Abarimu basubirishamo amasomo mu Rwanda: imibare, siyansi n’ibizamini',
    },
    intro: 'Find a tutor for a child or for yourself. Say the class, the subject and which days are good for you.',
    ask: ['Which classes and subjects do you teach?', 'Can a parent stay during the lesson?', 'What does one month cost?'],
  },
  {
    slug: 'language-lessons',
    category: 'lessons-languages',
    name: 'Language lessons',
    title: 'Language teachers in Rwanda',
    metaTitle: {
      en: 'Language teachers in Rwanda: English, French and Kinyarwanda lessons',
      rw: 'Abarimu b’indimi mu Rwanda: Icyongereza, Igifaransa n’Ikinyarwanda',
    },
    intro: 'Find someone to teach you English, French, Kinyarwanda or another language. Say how much you know now and why you want to learn.',
    ask: ['Do you teach online or face to face?', 'How many people are in one lesson?', 'Are the books in the price?'],
  },
  {
    slug: 'music-and-dance-lessons',
    category: 'lessons-music-and-dance',
    name: 'Music and dance lessons',
    title: 'Music and dance teachers in Rwanda',
    metaTitle: {
      en: 'Music and dance teachers in Rwanda: guitar, piano and traditional dance',
      rw: 'Abarimu b’umuziki n’imbyino mu Rwanda: gitari, piyano n’imbyino gakondo',
    },
    intro: 'Find someone to teach you an instrument, singing or traditional dance. Say your age group and if you already started.',
    ask: ['Do I need my own instrument?', 'Do you teach beginners and children?', 'How long is one lesson?'],
  },
  {
    slug: 'veterinary',
    category: 'animals-veterinary',
    name: 'Veterinary care',
    title: 'Veterinarians in Rwanda',
    metaTitle: {
      en: 'Veterinarians in Rwanda: cows, goats, poultry and pets',
      rw: 'Abavuzi b’amatungo mu Rwanda: inka, ihene, inkoko n’imbwa',
    },
    intro: 'Find someone to treat or vaccinate your cows, goats, pigs, poultry or pets. Say which animal it is, what you see and where you are.',
    ask: ['Can I see your licence from the Rwanda Council of Veterinary Doctors?', 'Are the medicine and the transport in the price?', 'How soon can you come?'],
  },
  {
    slug: 'drivers',
    category: 'transport-drivers',
    name: 'Drivers',
    title: 'Drivers in Rwanda',
    metaTitle: {
      en: 'Drivers in Rwanda: for your car, weddings, trips and lessons',
      rw: 'Abashoferi mu Rwanda: imodoka yawe, ubukwe, ingendo no kwiga gutwara',
    },
    intro: 'Find a driver for your car, a car with a driver or someone to teach you to drive. Say the day, where you start and where you go.',
    ask: ['Can I see your driving licence, and your permit if you carry people or teach?', 'Is the fuel in the price?', 'Is the car insured, and who pays if there is an accident?'],
  },
];

/** The API's groups, those people look for most first. The app's home has its own short list. */
export const SERVICE_GROUPS = [
  { slug: 'home-services', name: 'Home Services' },
  { slug: 'events', name: 'Events' },
  { slug: 'transport', name: 'Transport' },
  { slug: 'beauty', name: 'Beauty and fashion' },
  { slug: 'lessons', name: 'Lessons' },
  { slug: 'animals', name: 'Animals' },
  { slug: 'technology', name: 'Technology' },
  { slug: 'music-film', name: 'Music and film' },
  { slug: 'business', name: 'Business services' },
];

/** Under the question on the home page. The same list as POPULAR in the app's home. */
export const POPULAR_SERVICES = [
  'photography',
  'dance-and-culture',
  'drivers',
  'hair-and-barber',
  'plumbing',
  'veterinary',
  'tailoring-and-clothes',
  'electrical',
  'building-and-repairs',
  'cleaning',
  'carpentry',
  'catering',
]
  .map((slug) => SERVICE_PAGES.find((page) => page.slug === slug))
  .filter((page): page is ServicePage => Boolean(page));

/** The page of an API category, or null when it has none. */
export function servicePath(categorySlug?: string | null): string | null {
  const page = SERVICE_PAGES.find((item) => item.category === categorySlug);
  return page ? `/categories/${page.slug}` : null;
}

export function categoryIdOf(page: ServicePage, tree: CategoryNode[] | null): string | undefined {
  return (tree ?? []).flatMap((root) => root.children ?? []).find((leaf) => leaf.slug === page.category)?.id;
}

