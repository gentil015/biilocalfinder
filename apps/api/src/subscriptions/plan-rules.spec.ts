import { PLAN_FEATURES, PlanForRules, planTier, rulesForPlan } from './plan-rules';

const plan = (over: Partial<PlanForRules>): PlanForRules => ({ workspaceType: 'BUSINESS', name: 'FREE', slug: 'free', price: 0, ...over });
const rule = (over: Partial<PlanForRules>, key: string) => rulesForPlan(plan(over)).find((item) => item.key === key);

describe('plan rules', () => {
  it('leaves out features that make no sense for the provider type', () => {
    expect(rule({ workspaceType: 'INDIVIDUAL' }, 'branches')).toBeUndefined();
    expect(rule({ workspaceType: 'BUSINESS' }, 'jobs_passed_per_month')).toBeUndefined();
    expect(rule({ workspaceType: 'AGENCY' }, 'jobs_passed_per_month')).toMatchObject({ limit: 5, allowed: true });
  });

  it('never gives a bigger plan less than a smaller one', () => {
    const size = (value: unknown) => (value === null ? Infinity : Number(value));
    for (const feature of Object.values(PLAN_FEATURES)) {
      for (const tiers of Object.values(feature.values)) {
        expect(size(tiers.standard)).toBeGreaterThanOrEqual(size(tiers.free));
        expect(size(tiers.pro)).toBeGreaterThanOrEqual(size(tiers.standard));
      }
    }
  });

  it('uses the administrator override first, then the plan column, then the table', () => {
    expect(rule({}, 'max_team_members')?.limit).toBe(2);
    expect(rule({ maxTeamMembers: 4 }, 'max_team_members')?.limit).toBe(4);
    const entitlements = [{ featureKey: 'max_team_members', enabled: true, numericValue: null }];
    expect(rule({ maxTeamMembers: 4, entitlements }, 'max_team_members')).toMatchObject({ limit: null, allowed: true });
  });

  it('lets an administrator turn a switch on or off, and treats a limit of 0 as not allowed', () => {
    expect(rule({ entitlements: [{ featureKey: 'customers', enabled: true, numericValue: null }] }, 'customers')?.allowed).toBe(true);
    expect(rule({ name: 'PRO', slug: 'pro', entitlements: [{ featureKey: 'customers', enabled: false, numericValue: null }] }, 'customers')?.allowed).toBe(false);
    expect(rule({ entitlements: [{ featureKey: 'branches', enabled: false, numericValue: 0 }] }, 'branches')?.allowed).toBe(false);
  });

  it('treats an invented paid plan as Standard', () => {
    expect(planTier({ name: 'GOLD', slug: 'gold', price: 9000 })).toBe('standard');
    expect(planTier({ name: 'GOLD', slug: 'gold', price: 0 })).toBe('free');
  });
});
