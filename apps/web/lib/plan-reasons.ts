/** The app shows the same reasons (apps/mobile/src/utils/plan-reasons.ts): change both. */
export const PLAN_TEXT: Record<string, string> = {
  "why.search": "Be seen sooner in search",
  "why.search.body": "Your page gets a better place when clients look for your service.",
  "why.team": "A login for every worker",
  "why.team.body": "Up to {count} people can work here with you.",
  "why.team.all": "As many people as you want can work here with you.",
  "why.branches": "Keep each branch in order",
  "why.branches.body": "Up to {count} branches, each with its own people and jobs.",
  "why.branches.all": "As many branches as you want, each with its own people and jobs.",
  "why.managed": "Grow your network",
  "why.managed.body": "Work with up to {count} providers under your agency.",
  "why.managed.all": "Work with as many providers as you want under your agency.",
  "why.passed": "Pass on every job",
  "why.passed.body": "Give up to {count} jobs each month to your providers.",
  "why.passed.all": "No monthly limit on the jobs you give to your providers.",
  "why.calendar": "Avoid double bookings",
  "why.calendar.body": "One calendar shows who works when, and warns you if two jobs clash.",
  "why.customers": "Remember every client",
  "why.customers.body": "See who booked you before and keep private notes about them.",
  "why.report": "Know how your month went",
  "why.report.body": "Requests, finished jobs and money together in one report.",
  "why.commissions": "Know what you keep",
  "why.commissions.body": "Record each provider's share and see what stays with your agency.",
  "why.branded": "Look professional on paper",
  "why.branded.body": "Your business name is on top of your PDF offers and receipts.",
  "why.results": "See how each person is doing",
  "why.results.body": "The monthly report shows the results of each person in your team.",
  "why.providers": "See how each provider is doing",
  "why.providers.body": "The monthly report shows the results of each provider you manage.",
  "why.export": "Ready for your accountant",
  "why.export.body": "Download the monthly report and open it in Excel.",
  "why.offers": "Answer clients faster",
  "why.offers.body": "Save up to {count} usual prices and use them again in new offers.",
  "why.offers.all": "Save as many usual prices as you want and use them again in new offers.",
  "why.services": "Get found for more kinds of work",
  "why.services.body": "Show up to {count} services on your page.",
  "why.services.all": "Show as many services as you want on your page.",
  "why.photos": "Show more of your work",
  "why.photos.body": "Up to {count} photos, so clients can judge the quality.",
  "why.photos.all": "As many photos as you want, so clients can judge the quality.",
  "why.videos": "Show your work on video",
  "why.videos.body": "Add up to {count} videos of your work.",
  "why.videos.all": "Add as many videos of your work as you want.",
  "for.INDIVIDUAL.standard": "When you have regular clients",
  "for.INDIVIDUAL.pro": "When this is your full-time work",
  "for.TEAM.standard": "When several people share the work",
  "for.TEAM.pro": "When you lead a bigger team",
  "for.BUSINESS.standard": "When you have staff and regular jobs",
  "for.BUSINESS.pro": "When you run several branches",
  "for.AGENCY.standard": "When you give jobs to providers every week",
  "for.AGENCY.pro": "When you manage many providers",
  "day": "About {price} a day",
  "plus": "Everything in {plan}, and also:",
  "all": "See everything in this plan",
  "next": "A good next step for you",
  "fullNow": "Full on your plan now: {things}",
  "ask": "Ask for this plan",
  "noCut": "We take nothing from what clients pay you.",
  "nudge": "What the {plan} plan gives you",
};
type TextKey = string;

interface PlanLike {
  slug?: string;
  workspaceType?: string;
  price: string | number;
  features?: Record<string, unknown> | null;
  rules?: { key: string; kind: 'limit' | 'switch'; allowed: boolean; limit: number | null }[];
  entitlements?: { featureKey: string; numericValue: number | null }[];
}

type Text = { title: TextKey; body: TextKey; all?: TextKey };
const text = (name: string): Text => ({ title: `why.${name}`, body: `why.${name}.body`, all: `why.${name}.all` });

const REASONS: Record<string, Text> = {
  search: text('search'),
  max_team_members: text('team'),
  branches: text('branches'),
  max_managed_providers: text('managed'),
  jobs_passed_per_month: text('passed'),
  team_calendar: text('calendar'),
  customers: text('customers'),
  monthly_report: text('report'),
  commissions: text('commissions'),
  branded_documents: text('branded'),
  performance: text('results'),
  report_export: text('export'),
  saved_offers: text('offers'),
  max_active_services: text('services'),
  max_portfolio_images: text('photos'),
  max_portfolio_videos: text('videos'),
};

/** What matters most to each kind of provider comes first; the rest follows in the order above. */
const FIRST: Record<string, string[]> = {
  INDIVIDUAL: ['search', 'max_active_services', 'customers', 'max_portfolio_images', 'saved_offers'],
  TEAM: ['max_team_members', 'search', 'team_calendar', 'performance', 'customers', 'monthly_report'],
  BUSINESS: ['branches', 'search', 'max_team_members', 'performance', 'team_calendar', 'report_export', 'monthly_report'],
  AGENCY: ['max_managed_providers', 'search', 'jobs_passed_per_month', 'commissions', 'performance', 'report_export', 'team_calendar'],
};

/** undefined: the plan does not say. null: no limit. */
type Allowed = number | null | undefined;

function allowed(plan: PlanLike, key: string): Allowed {
  if (key === 'search') return Number(plan.features?.search_visibility_multiplier ?? 1);
  const rule = plan.rules?.find((item) => item.key === key);
  if (rule) return rule.kind === 'limit' ? rule.limit : Number(rule.allowed);
  const row = plan.entitlements?.find((item) => item.featureKey === key);
  return row && row.numericValue != null ? row.numericValue : undefined;
}

export interface Reason {
  key: string;
  title: TextKey;
  body: TextKey;
  count: number | null;
}

/**
 * Why a provider would pay for this plan: only what it really adds to the plan
 * before it. The numbers come from the plan itself, so a change in Admin
 * changes the reason, and something a plan does not add is never promised.
 */
export function reasonsFor(plan: PlanLike, previous: PlanLike): Reason[] {
  const type = plan.workspaceType ?? 'INDIVIDUAL';
  const order = [...new Set([...(FIRST[type] ?? []), ...Object.keys(REASONS)])];
  return order.flatMap((key): Reason[] => {
    const now = allowed(plan, key);
    const before = allowed(previous, key);
    if (now === undefined || before === undefined || before === null) return [];
    if (now !== null && now <= before) return [];
    const words = key === 'performance' && type === 'AGENCY' ? text('providers') : REASONS[key];
    return [{ key, title: words.title, body: now === null && words.all ? words.all : words.body, count: now }];
  });
}

/** "When you run several branches". Only for the plans we named ourselves. */
export function madeFor(plan: PlanLike): TextKey | null {
  const key = `for.${plan.workspaceType}.${plan.slug}`;
  return key in PLAN_TEXT ? (key as TextKey) : null;
}

/** A month's price spread over 30 days, rounded up to the next 10 so it never looks cheaper than it is. */
export function pricePerDay(price: string | number): number {
  return Math.ceil(Number(price) / 30 / 10) * 10;
}

/** The first plan above the current one that gives more of something the provider has used up. */
export function nextStep<T extends PlanLike>(plans: T[], current: PlanLike, fullKeys: string[]): T | undefined {
  if (fullKeys.length === 0) return undefined;
  return [...plans]
    .sort((a, b) => Number(a.price) - Number(b.price))
    .find((plan) => Number(plan.price) > Number(current.price) && reasonsFor(plan, current).some((reason) => fullKeys.includes(reason.key)));
}
