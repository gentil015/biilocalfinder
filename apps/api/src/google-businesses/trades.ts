/**
 * What we ask Google for, by category slug. A category that is not here is
 * never sent. What a visitor typed is never sent either: only these words.
 */
export const GOOGLE_WORDS: Record<string, string> = {
  'home-services-cleaning': 'cleaning service',
  'home-services-plumbing': 'plumber',
  'home-services-electrical': 'electrician',
  'home-services-painting': 'house painter',
  'events-event-planning': 'event planner',
  'events-decoration': 'event decoration service',
  'events-catering': 'catering service',
  'events-dj': 'DJ service',
  'events-mc-entertainment': 'live band',
  'events-photography': 'photographer',
  'music-film-music-production': 'recording studio',
  'music-film-film-making': 'video production company',
  'technology-video-editing': 'video production company',
  'technology-software-development': 'software company',
  'technology-web-design': 'web design company',
  'technology-graphic-design': 'graphic designer',
  'technology-digital-marketing': 'digital marketing agency',
  'technology-computer-and-phone-repair': 'computer and phone repair',
  'technology-wifi-and-cctv': 'CCTV and network installer',
  'business-business-advice': 'business consultant',
  'business-accounting-and-tax': 'accountant',
};
