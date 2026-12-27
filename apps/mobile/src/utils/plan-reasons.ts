import { en, type TranslationKey } from '@/src/i18n/messages';

/** The website shows the same reasons (apps/web/lib/plan-reasons.ts): change both. */
type TextKey = TranslationKey;

interface PlanLike {
  slug?: string;
  workspaceType?: string;
  price: string | number;
  features?: Record<string, unknown> | null;
  rules?: { key: string; kind: 'limit' | 'switch'; allowed: boolean; limit: number | null }[];
  entitlements?: { featureKey: string; numericValue: number | null }[];
}

type Text = { title: TextKey; body: TextKey; all?: TextKey };
const text = (name: string): Text => ({ title: `plan.why.${name}` as TextKey, body: `plan.why.${name}.body` as TextKey, all: `plan.why.${name}.all` as TextKey });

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
  const key = `plan.for.${plan.workspaceType}.${plan.slug}`;
  return key in en ? (key as TextKey) : null;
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
