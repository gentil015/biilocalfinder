import { PLAN_TEXT } from '../../web/lib/plan-reasons';
import { dictionaries, en } from '@/src/i18n/messages';
import { madeFor, nextStep, pricePerDay, reasonsFor } from '@/src/utils/plan-reasons';

const limit = (key: string, value: number | null) => ({ key, kind: 'limit' as const, allowed: true, limit: value });
const tool = (key: string, allowed: boolean) => ({ key, kind: 'switch' as const, allowed, limit: null });
const plan = (slug: string, price: number, rules: ReturnType<typeof limit | typeof tool>[], type = 'BUSINESS', more = {}) => ({ slug, price, workspaceType: type, rules, ...more });

const free = plan('free', 0, [limit('max_team_members', 2), limit('branches', 1), tool('customers', false), tool('report_export', false)]);
const standard = plan('standard', 10000, [limit('max_team_members', 10), limit('branches', 3), tool('customers', true), tool('report_export', false)]);
const pro = plan('pro', 25000, [limit('max_team_members', 30), limit('branches', null), tool('customers', true), tool('report_export', true)]);

describe('reasons to pay', () => {
  it('names only what the plan adds, most important first', () => {
    expect(reasonsFor(standard, free).map((r) => [r.key, r.count])).toEqual([['branches', 3], ['max_team_members', 10], ['customers', 1]]);
    expect(reasonsFor(pro, standard).map((r) => r.key)).toEqual(['branches', 'max_team_members', 'report_export']);
  });

  it('says "no limit" when there is none, and nothing when a plan adds nothing', () => {
    expect(reasonsFor(pro, standard)[0]).toMatchObject({ body: 'plan.why.branches.all', count: null });
    expect(reasonsFor(plan('gold', 90000, pro.rules), pro)).toEqual([]);
  });

  it('promises a better place in search only when the plan really gives it', () => {
    const paid = plan('standard', 3000, [], 'INDIVIDUAL', { features: { search_visibility_multiplier: 1.2 } });
    expect(reasonsFor(paid, plan('free', 0, [], 'INDIVIDUAL')).map((r) => r.key)).toEqual(['search']);
    expect(reasonsFor(plan('pro', 25000, [], 'BUSINESS', { features: { visibility: 'priority' } }), free)).toEqual([]);
  });

  it('suggests a plan only when something is used up and that plan gives more of it', () => {
    const all = [pro, free, standard];
    expect(nextStep(all, free, [])).toBeUndefined();
    expect(nextStep(all, free, ['max_team_members'])).toBe(standard);
    expect(nextStep(all, free, ['report_export'])).toBe(pro);
    expect(nextStep(all, pro, ['max_team_members'])).toBeUndefined();
  });

  it('never makes the day price look lower than it is', () => {
    expect([3000, 10000, 25000].map(pricePerDay)).toEqual([100, 340, 840]);
  });

  it('has every text in five languages, the same English as the website', () => {
    for (const key of Object.keys(en).filter((item) => /^plan\.(why|for)\./.test(item)) as (keyof typeof en)[]) {
      expect(PLAN_TEXT[key.slice(5)]).toBe(en[key]);
      for (const words of Object.values(dictionaries)) expect(words[key]).toBeTruthy();
    }
    expect(madeFor(pro)).toBe('plan.for.BUSINESS.pro');
    expect(madeFor(plan('gold', 1, []))).toBeNull();
  });
});
