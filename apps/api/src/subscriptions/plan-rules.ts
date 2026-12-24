import { ProviderType } from '@prisma/client';

/**
 * What each kind of provider may do on each plan. This table is the default;
 * an administrator can override any cell on /admin/plans, which stores a
 * `plan_entitlements` row. The server enforces the result, the web only shows it.
 *
 * A limit of null means "no limit". A feature is simply absent for provider
 * types it makes no sense for (branches are for businesses, passing jobs on is
 * for agencies). Limits never remove anything: a provider over a limit keeps
 * what they have and only cannot add more.
 *
 * Incoming client requests are deliberately NOT limited on any plan: blocking
 * them would leave a client without an answer.
 */
export type PlanTier = 'free' | 'standard' | 'pro';
export type RuleValue = boolean | number | null;

export type FeatureKey =
  | 'max_team_members'
  | 'max_managed_providers'
  | 'saved_offers'
  | 'branches'
  | 'jobs_passed_per_month'
  | 'branded_documents'
  | 'team_calendar'
  | 'customers'
  | 'monthly_report'
  | 'report_export'
  | 'performance'
  | 'commissions';

interface Feature {
  kind: 'limit' | 'switch';
  /** Used in messages: "2 team members", "Customer list". */
  noun: string;
  /** Plan column that already holds this limit, if any. */
  column?: 'maxTeamMembers' | 'maxManagedProviders';
  values: Partial<Record<ProviderType, Record<PlanTier, RuleValue>>>;
}

const tiers = (free: RuleValue, standard: RuleValue, pro: RuleValue): Record<PlanTier, RuleValue> => ({ free, standard, pro });

export const PLAN_FEATURES: Record<FeatureKey, Feature> = {
  max_team_members: {
    kind: 'limit',
    noun: 'people in the team',
    column: 'maxTeamMembers',
    values: { INDIVIDUAL: tiers(1, 1, 1), TEAM: tiers(2, 6, 15), BUSINESS: tiers(2, 10, 30), AGENCY: tiers(2, 8, 20) },
  },
  max_managed_providers: {
    kind: 'limit',
    noun: 'managed providers',
    column: 'maxManagedProviders',
    values: { AGENCY: tiers(3, 15, 50) },
  },
  jobs_passed_per_month: {
    kind: 'limit',
    noun: 'jobs passed on per month',
    values: { AGENCY: tiers(5, null, null) },
  },
  branches: { kind: 'limit', noun: 'branches', values: { BUSINESS: tiers(1, 3, null) } },
  saved_offers: {
    kind: 'limit',
    noun: 'saved offers',
    values: { INDIVIDUAL: tiers(1, 10, null), TEAM: tiers(2, 15, null), BUSINESS: tiers(3, 20, null), AGENCY: tiers(3, 20, null) },
  },
  team_calendar: {
    kind: 'switch',
    noun: 'The calendar',
    values: { INDIVIDUAL: tiers(true, true, true), TEAM: tiers(false, true, true), BUSINESS: tiers(false, true, true), AGENCY: tiers(false, true, true) },
  },
  customers: {
    kind: 'switch',
    noun: 'The customer list',
    values: { INDIVIDUAL: tiers(false, true, true), TEAM: tiers(false, true, true), BUSINESS: tiers(false, true, true), AGENCY: tiers(false, true, true) },
  },
  monthly_report: {
    kind: 'switch',
    noun: 'The monthly report',
    values: { INDIVIDUAL: tiers(false, true, true), TEAM: tiers(false, true, true), BUSINESS: tiers(false, true, true), AGENCY: tiers(false, true, true) },
  },
  commissions: { kind: 'switch', noun: 'The commission record', values: { AGENCY: tiers(false, true, true) } },
  branded_documents: {
    kind: 'switch',
    noun: 'Your own letterhead on PDFs',
    values: { INDIVIDUAL: tiers(false, true, true), TEAM: tiers(false, true, true), BUSINESS: tiers(false, true, true), AGENCY: tiers(false, true, true) },
  },
  performance: {
    kind: 'switch',
    noun: 'Results per person',
    values: { TEAM: tiers(false, false, true), BUSINESS: tiers(false, false, true), AGENCY: tiers(false, false, true) },
  },
  report_export: {
    kind: 'switch',
    noun: 'The Excel (CSV) download',
    values: { INDIVIDUAL: tiers(false, false, true), TEAM: tiers(false, false, true), BUSINESS: tiers(false, false, true), AGENCY: tiers(false, false, true) },
  },
};

export const FEATURE_KEYS = Object.keys(PLAN_FEATURES) as FeatureKey[];

export interface PlanForRules {
  workspaceType: ProviderType;
  name: string;
  slug: string;
  price: unknown;
  maxTeamMembers?: number | null;
  maxManagedProviders?: number | null;
  entitlements?: Array<{ featureKey: string; enabled: boolean; numericValue: number | null }>;
}

export interface PlanRule {
  key: FeatureKey;
  kind: 'limit' | 'switch';
  /** Limits: at least one allowed. Switches: turned on. */
  allowed: boolean;
  /** Limits only. null = no limit. */
  limit: number | null;
}

export function planTier(plan: Pick<PlanForRules, 'name' | 'slug' | 'price'>): PlanTier {
  for (const value of [plan.slug, plan.name]) {
    const name = (value ?? '').toLowerCase();
    if (name === 'free' || name === 'standard' || name === 'pro') return name;
  }
  // A plan an administrator invented: a paid one is worth at least Standard.
  return Number(plan.price) > 0 ? 'standard' : 'free';
}

/** The rules that apply to a plan's provider type, overrides included. */
export function rulesForPlan(plan: PlanForRules): PlanRule[] {
  const tier = planTier(plan);
  return FEATURE_KEYS.flatMap((key): PlanRule[] => {
    const feature = PLAN_FEATURES[key];
    const byTier = feature.values[plan.workspaceType];
    if (!byTier) return [];
    const override = plan.entitlements?.find((item) => item.featureKey === key);
    if (feature.kind === 'switch') {
      return [{ key, kind: feature.kind, allowed: override ? override.enabled : byTier[tier] === true, limit: null }];
    }
    const column = feature.column ? plan[feature.column] : undefined;
    const limit = override ? override.numericValue : (column ?? (byTier[tier] as number | null));
    return [{ key, kind: feature.kind, allowed: limit === null || limit > 0, limit }];
  });
}
