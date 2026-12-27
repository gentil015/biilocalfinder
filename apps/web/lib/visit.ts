import { growthApi } from '@/lib/api';

const KEY = 'bii.visit';
const DAYS = 30;
const TOLD = 'bii.visit-told';

interface Visit {
  /** A random number. It says nothing about the person. */
  id: string;
  at: number;
  source?: string;
  medium?: string;
  campaign?: string;
}

/** Some adverts add only their own mark to the address. */
const CLICK_MARKS: Record<string, string> = { gclid: 'google', gbraid: 'google', wbraid: 'google', fbclid: 'facebook', ttclid: 'tiktok', twclid: 'x' };
/** Coming back from these is a step on our own way, not where someone came from. */
const OWN_WAY = /(^|\.)(biilocalfinder\.com|accounts\.google\.com|pesapal\.com)$/;

function fromAddress(): Omit<Visit, 'id' | 'at'> | null {
  const query = new URLSearchParams(window.location.search);
  const source = query.get('utm_source') || Object.keys(CLICK_MARKS).flatMap((mark) => (query.has(mark) ? CLICK_MARKS[mark] : []))[0] || (query.get('ref') ? 'invite' : '');
  if (!source) return null;
  return { source: source.toLowerCase(), medium: query.get('utm_medium') ?? undefined, campaign: query.get('utm_campaign') ?? undefined };
}

function fromReferrer(): string | undefined {
  try {
    const host = new URL(document.referrer).hostname.replace(/^www\./, '');
    return host === window.location.hostname.replace(/^www\./, '') || OWN_WAY.test(host) ? undefined : host;
  } catch {
    return undefined;
  }
}

/** This visit, or null for someone whose browser says not to follow them. */
function visit(): Visit | null {
  try {
    if ((navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl) return null;
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Visit | null;
    const fresh = saved && Date.now() - saved.at < DAYS * 86_400_000 ? saved : null;
    const advert = fromAddress();
    if (fresh && (!advert || fresh.source === advert.source && fresh.campaign === advert.campaign)) return fresh;
    // Another advert is a new visit, so each advert gets what it brought.
    const next: Visit = { id: crypto.randomUUID(), at: Date.now(), ...(advert ?? { source: fromReferrer() }) };
    localStorage.setItem(KEY, JSON.stringify(next));
    return next;
  } catch {
    return null;
  }
}

export const visitId = () => visit()?.id;

/** Counts a step. Never gets in the way when it fails. */
export function track(name: string, meta?: Record<string, unknown>) {
  const now = visit();
  if (!now) return;
  void growthApi.track({
    name,
    sessionId: now.id,
    utmSource: now.source,
    utmMedium: now.medium,
    utmCampaign: now.campaign,
    landingPage: window.location.pathname,
    meta,
  });
}

/** Once for every visit and tab. */
export function trackVisit() {
  const now = visit();
  if (!now) return;
  try {
    if (sessionStorage.getItem(TOLD) === now.id) return;
    sessionStorage.setItem(TOLD, now.id);
  } catch {
    return;
  }
  track('campaign_page_view');
}

let lastSearch = '';
let waiting = 0;
/** What someone looked for and how many people we had. Counted when they stop changing it. */
export function trackSearch(words: string, found: number) {
  window.clearTimeout(waiting);
  waiting = window.setTimeout(() => {
    const key = `${words}|${found}`;
    if (key === lastSearch) return;
    lastSearch = key;
    track('service_search', { words: words.slice(0, 80), found });
  }, 1200);
}
