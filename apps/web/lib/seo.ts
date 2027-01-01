import type { Metadata } from 'next';
import { formatBusinessName, formatServiceTitle } from '@/lib/format';
import { kinyarwandaPath, languagePair } from '@/lib/page-language';

export const PRODUCTION_SITE_URL = 'https://biilocalfinder.com';

const PROJECT_PRODUCTION_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : null;
const DEPLOYMENT_URL = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null;

export const SITE_NAME = 'BII LocalFinder';

// `NEXT_PUBLIC_SITE_URL` always wins. Otherwise production canonicalises to the
// custom domain, not to a Vercel preview/deployment URL, so crawlers never see
// multiple hosts for the same page. Local development keeps localhost.
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.NODE_ENV === 'production'
    ? PRODUCTION_SITE_URL
    : PROJECT_PRODUCTION_URL || DEPLOYMENT_URL || process.env.WEB_URL) ||
  'http://localhost:3000'
).replace(/\/+$/, '');

export const DEFAULT_TITLE = 'BII LocalFinder: find local services in Rwanda';
export const DEFAULT_DESCRIPTION =
  'Find photographers, plumbers, electricians, cleaners and event services in Rwanda. See prices and reviews, ask for a price for free, and pay the provider directly.';

// Public company and contact details. The phone and email are shown in the
// landing-page About section, the site footer and the organization JSON-LD.
// They can still be overridden at deploy time without a code change.
export const COMPANY_NAME = 'BII Technologies';
export const COMPANY_LEADER = 'Dushime Gentil';
export const COMPANY_LEADER_ROLE = 'Founder & Chief Executive Officer';
export const SUPPORT_EMAIL =
  process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'support@biilocalfinder.com';
export const SUPPORT_PHONE = process.env.NEXT_PUBLIC_SUPPORT_PHONE || '+250 795 946 213';
export const SERVICE_AREAS = ['Kigali', 'Rubavu', 'Musanze', 'Huye'];
export const COMPANY_LOCATION = 'Kigali, Rwanda · Serving clients worldwide';

export function absoluteUrl(path = '/') {
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export function absoluteImageUrl(value?: string | null) {
  if (!value) return undefined;
  if (/^https?:\/\//i.test(value)) return value;
  return absoluteUrl(value);
}

export function truncateText(value: string | null | undefined, maxLength = 160) {
  const text = value?.replace(/\s+/g, ' ').trim();
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 1).trimEnd()}…`;
}

/** The picture of a shared link when a page has none of its own (app/opengraph-image.tsx). */
export const SHARE_IMAGE = { url: '/opengraph-image', width: 1200, height: 630, alt: SITE_NAME };

/** Title, description, address and sharing card of a public page, from one place. */
export function pageMetadata({
  title,
  description,
  path,
  language,
}: {
  title: string;
  description: string;
  /** Without the language. */
  path: string;
  /** Only for a page that exists in both languages. */
  language?: 'en' | 'rw';
}): Metadata {
  const url = language === 'rw' ? kinyarwandaPath(path)! : path;
  const short = truncateText(description);
  return {
    title,
    description: short,
    alternates: { canonical: url, ...(language ? { languages: languagePair(path) } : {}) },
    openGraph: { type: 'website', siteName: SITE_NAME, title, description: short, url, locale: language === 'rw' ? 'rw_RW' : 'en_RW', images: [SHARE_IMAGE] },
    twitter: { card: 'summary_large_image', title, description: short, images: [SHARE_IMAGE.url] },
  };
}

/** Where a provider works, as far as they told us. */
const placeOf = (provider: any): string => provider.location?.city || provider.location?.country || 'Rwanda';

/** The kind of work first: a provider's own title for a service is often a whole sentence. */
const servicesOf = (provider: any): string[] => [
  ...new Set<string>((provider.services ?? []).map((offering: any) => offering.service?.name ?? offering.title).filter(Boolean)),
];

export function providerTitle(provider: any) {
  const name = formatBusinessName(provider.businessName);
  return `${name}: ${servicesOf(provider)[0] ?? 'local provider'} in ${placeOf(provider)}`;
}

const PRICE_NOTE = `See their work, prices and reviews, and ask for a price for free on ${SITE_NAME}.`;

/** Their own words when those say enough, or else with ours after them. */
function describe(own: string | null | undefined, ours: string) {
  const words = own?.replace(/\s+/g, ' ').trim() ?? '';
  if (words.length >= 70) return truncateText(words);
  return truncateText(words.length >= 25 ? `${words.replace(/[\s.]+$/, '')}. ${ours}` : ours);
}

export function providerDescription(provider: any) {
  const all = servicesOf(provider).slice(0, 4);
  const does = all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}` : all[0] ?? 'local services';
  return describe(
    provider.description?.trim() || provider.bio,
    `${formatBusinessName(provider.businessName)} offers ${does} in ${placeOf(provider)}. ${PRICE_NOTE}`,
  );
}

/** A service's name for people: no shouting, and no form words left at the end. */
export const offeringName = (offering: any): string =>
  formatServiceTitle((offering.title || offering.service?.name || 'Local service').replace(/(\s+Description)?[\s:.–-]+$/i, ''));

export const offeringTitle = (offering: any) =>
  `${offeringName(offering)} by ${formatBusinessName(offering.provider.businessName)} in ${placeOf(offering.provider)}`;

export function offeringDescription(offering: any) {
  return describe(
    offering.description,
    `${offeringTitle(offering)}. ${PRICE_NOTE}`,
  );
}
