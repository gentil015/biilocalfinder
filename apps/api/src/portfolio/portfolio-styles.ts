import { BadRequestException } from '@nestjs/common';

/**
 * What a portfolio looks like for each trade: a painter shows before and after,
 * a caterer shows dishes, a DJ shows a mix. This is the only place that decides
 * it. The website and the app draw the style they are told and translate the
 * keys, so a new trade needs a line here and texts for any new key.
 */
export type PortfolioStyle =
  | 'BEFORE_AFTER' // two photos of the same place
  | 'REPAIR' // the problem, the work, the result
  | 'ALBUM' // photos in their own shape
  | 'EVENT' // a big cover and the facts of the day
  | 'MENU' // a name under every photo
  | 'SHOW' // music styles and a mix or video to play
  | 'PHOTOS'; // any other trade

export interface PortfolioField {
  key: string;
  /** How many answers may be chosen. */
  max: number;
  options: string[];
}

export interface PortfolioGuide {
  style: PortfolioStyle;
  fields: PortfolioField[];
  /** Accepts a link to a video or a mix. */
  link: boolean;
}

export type PortfolioDetails = Record<string, string[]>;

const field = (key: string, options: string[], max = 1): PortfolioField => ({ key, options, max });

const PLACE = field('place', ['house', 'apartment', 'office', 'shop']);
const TIME = field('time', ['few_hours', 'one_day', 'few_days', 'week_or_more']);
const GUESTS = field('guests', ['up_to_50', '50_to_100', '100_to_300', 'over_300']);
const EVENT = field('event', ['wedding', 'birthday', 'company', 'conference', 'launch', 'other_event']);

const MUSIC = field('music', ['afrobeat', 'amapiano', 'gospel', 'hip_hop', 'reggae', 'traditional', 'oldies'], 3);

const BY_CATEGORY: Record<string, PortfolioGuide> = {
  'home-services-cleaning': { style: 'BEFORE_AFTER', link: false, fields: [PLACE, TIME] },
  'home-services-painting': {
    style: 'BEFORE_AFTER',
    link: false,
    fields: [field('surface', ['inside_walls', 'outside_walls', 'ceiling', 'wood', 'metal'], 3), PLACE, TIME],
  },
  'home-services-plumbing': {
    style: 'REPAIR',
    link: false,
    fields: [field('water_problem', ['leak', 'blocked', 'no_water', 'toilet', 'water_heater', 'new_pipes']), PLACE, TIME],
  },
  'home-services-electrical': {
    style: 'REPAIR',
    link: false,
    fields: [field('power_problem', ['no_power', 'sockets', 'lights', 'breaker', 'new_wiring']), PLACE, TIME],
  },
  'events-event-planning': { style: 'EVENT', link: true, fields: [EVENT, GUESTS] },
  'events-decoration': {
    style: 'EVENT',
    link: true,
    fields: [EVENT, field('decor', ['balloons', 'flowers', 'stage', 'lights', 'tables'], 3), GUESTS],
  },
  'events-catering': {
    style: 'MENU',
    link: false,
    fields: [field('food', ['local', 'continental', 'asian', 'mixed']), field('serving', ['buffet', 'at_the_table', 'snacks']), GUESTS],
  },
  'events-dj': {
    style: 'SHOW',
    link: true,
    fields: [MUSIC, EVENT, GUESTS],
  },
  'events-mc-entertainment': {
    style: 'SHOW',
    link: true,
    fields: [MUSIC, EVENT, GUESTS],
  },
  'events-dance-and-culture': { style: 'SHOW', link: true, fields: [EVENT, GUESTS] },
  'home-services-carpentry': { style: 'PHOTOS', link: false, fields: [PLACE, TIME] },
  'music-film-music-production': { style: 'SHOW', link: true, fields: [MUSIC] },
  'events-photography': {
    style: 'ALBUM',
    link: true,
    fields: [field('shoot', ['wedding', 'event', 'portrait', 'product', 'family']), field('setting', ['outdoors', 'indoors', 'studio'])],
  },
};

const OTHER: PortfolioGuide = { style: 'PHOTOS', link: true, fields: [TIME] };

/** Categories an administrator adds later follow their group until they get a line above. */
export function guideFor(categorySlug?: string | null): PortfolioGuide {
  if (!categorySlug) return OTHER;
  if (BY_CATEGORY[categorySlug]) return BY_CATEGORY[categorySlug];
  if (categorySlug.startsWith('home-services-')) return { style: 'BEFORE_AFTER', link: false, fields: [PLACE, TIME] };
  if (categorySlug.startsWith('events-')) return { style: 'EVENT', link: true, fields: [EVENT, GUESTS] };
  return OTHER;
}

/** Refuses answers this trade does not have. */
export function checkDetails(guide: PortfolioGuide, details: unknown): PortfolioDetails {
  if (details === null || typeof details !== 'object' || Array.isArray(details)) {
    throw new BadRequestException('Details must be a list of answers');
  }
  const result: PortfolioDetails = {};
  for (const [key, value] of Object.entries(details)) {
    const known = guide.fields.find((item) => item.key === key);
    const answers = Array.isArray(value) ? [...new Set(value)] : null;
    if (!known || !answers || answers.length > known.max || answers.some((answer) => !known.options.includes(answer as string))) {
      throw new BadRequestException(`"${key.slice(0, 40)}" does not fit this service. Choose from the list.`);
    }
    if (answers.length) result[key] = answers as string[];
  }
  return result;
}

/** Keeps the saved answers that still fit, for example after the service changed. */
export function fittingDetails(guide: PortfolioGuide, details: unknown): PortfolioDetails {
  const saved = details && typeof details === 'object' && !Array.isArray(details) ? (details as Record<string, unknown>) : {};
  const result: PortfolioDetails = {};
  for (const { key, options, max } of guide.fields) {
    const value = saved[key];
    const answers = Array.isArray(value) ? value.filter((answer) => options.includes(answer as string)).slice(0, max) : [];
    if (answers.length) result[key] = answers as string[];
  }
  return result;
}

const LINK_HOSTS = [
  'youtube.com',
  'youtu.be',
  'vimeo.com',
  'soundcloud.com',
  'mixcloud.com',
  'audiomack.com',
  'spotify.com',
  'instagram.com',
  'tiktok.com',
  'facebook.com',
];

/** Only well-known places for music and video, so a portfolio cannot send clients to a trap. */
export function checkLink(guide: PortfolioGuide, link: string): string {
  if (!guide.link) throw new BadRequestException('This service does not use a link');
  let url: URL;
  try {
    const text = link.trim();
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    throw new BadRequestException('This link is not correct. Copy it again.');
  }
  const host = url.hostname.toLowerCase();
  const known = LINK_HOSTS.some((item) => host === item || host.endsWith(`.${item}`));
  if (!known || url.username || url.password || url.port) {
    throw new BadRequestException('Use a link from YouTube, Vimeo, SoundCloud, Mixcloud, Audiomack, Spotify, Instagram, TikTok or Facebook.');
  }
  url.protocol = 'https:';
  return url.toString();
}

/** The provider's category when all their services are in the same one. */
export function onlyCategory(services: { service: { category: { slug: string } } }[]): string | undefined {
  const slugs = new Set(services.map(({ service }) => service.category.slug));
  return slugs.size === 1 ? [...slugs][0] : undefined;
}

/**
 * What clients and the provider receive: the project and how to draw it.
 * Older projects name no service. When the provider works in one category only,
 * such a project is drawn like that trade, unless it already holds answers or a
 * link of its own, which another trade could hide.
 */
export function withStyle<T extends { details?: unknown; link?: string | null; service?: { category?: { slug: string } | null } | null }>(
  project: T,
  category?: string,
) {
  const plain = !project.service && !project.link && Object.keys(project.details ?? {}).length === 0;
  const guide = guideFor(project.service?.category?.slug ?? (plain ? category : null));
  return {
    ...project,
    style: guide.style,
    details: fittingDetails(guide, project.details),
    link: guide.link ? (project.link ?? null) : null,
  };
}
