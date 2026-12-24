'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminApi, type PlanChanges, type SubscriptionPlan } from '@/lib/api';
import { ruleLabel } from '@/lib/plan-rules';
import { formatCurrency } from '@/lib/format';
import { LoadingBlock, PageHeader, ErrorState } from '@/components/ui/page';

const TYPES: { value: string; label: string }[] = [
  { value: 'INDIVIDUAL', label: 'Individual' },
  { value: 'TEAM', label: 'Team' },
  { value: 'BUSINESS', label: 'Business' },
  { value: 'AGENCY', label: 'Agency' },
];

const LIMITS = [
  { key: 'maxServices', label: 'Services' },
  { key: 'maxPortfolioImages', label: 'Photos' },
  { key: 'maxPortfolioVideos', label: 'Videos' },
] as const;

export default function AdminPlansPage() {
  const [plans, setPlans] = useState<SubscriptionPlan[] | null>(null);
  const [type, setType] = useState('INDIVIDUAL');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setPlans(await adminApi.plans());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the plans');
    }
  }, []);
  useEffect(() => void load(), [load]);

  return (
    <main className="page-workspace py-6 md:py-8">
      <PageHeader
        title="Plans and prices"
        description="A new price starts with the next payment. Time already paid for does not change."
      />
      {error && (
        <ErrorState className="mb-4" title={error} onRetry={() => void load()} />
      )}
      <div className="tabs mb-5" role="group" aria-label="Kind of provider">
        {TYPES.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={type === option.value}
            onClick={() => setType(option.value)}
            className="tab"
          >
            {option.label}
          </button>
        ))}
      </div>
      {!plans && !error && <LoadingBlock label="Loading plans…" />}
      <div className="grid gap-4 lg:grid-cols-3">
        {plans
          ?.filter((plan) => plan.workspaceType === type)
          .map((plan) => (
            <PlanForm
              key={plan.id}
              plan={plan}
              onSaved={(saved) => setPlans((all) => all?.map((item) => (item.id === saved.id ? { ...item, ...saved } : item)) ?? null)}
            />
          ))}
      </div>
    </main>
  );
}

function PlanForm({ plan, onSaved }: { plan: SubscriptionPlan; onSaved: (plan: SubscriptionPlan) => void }) {
  const [price, setPrice] = useState(String(Number(plan.price)));
  const [limits, setLimits] = useState(() =>
    Object.fromEntries(LIMITS.map(({ key }) => [key, plan[key] == null ? '' : String(plan[key])])),
  );
  const [offered, setOffered] = useState(plan.isActive);
  const [rules, setRules] = useState(() => Object.fromEntries((plan.rules ?? []).map((rule) => [rule.key, rule.kind === 'switch' ? rule.allowed : rule.limit === null ? '' : String(rule.limit)])));
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const changes: PlanChanges = Object.fromEntries(
      LIMITS.map(({ key }) => [key, limits[key].trim() === '' ? null : Number(limits[key])]),
    );
    if (!plan.isDefault) {
      changes.price = Number(price);
      changes.isActive = offered;
    }
    setSaving(true);
    setResult(null);
    try {
      await adminApi.updatePlan(plan.id, changes);
      // Only what changed: an untouched rule keeps following the standard table.
      const changed = (plan.rules ?? []).flatMap((rule) => {
        const value = rules[rule.key];
        const now = typeof value === 'boolean' ? value : value.trim() === '' ? null : Number(value);
        return now === (rule.kind === 'switch' ? rule.allowed : rule.limit) ? [] : [[rule.key, now] as const];
      });
      const saved = changed.length ? await adminApi.updatePlanRules(plan.id, Object.fromEntries(changed)) : { ...plan, ...changes, price: changes.price ?? plan.price };
      onSaved(saved as SubscriptionPlan);
      setResult({ ok: true, text: `Saved. Providers now see ${Number(saved.price) ? formatCurrency(saved.price, saved.currency) : 'Free'}.` });
    } catch (err) {
      setResult({ ok: false, text: err instanceof Error ? err.message : 'Could not save' });
    } finally {
      setSaving(false);
    }
  };

  const id = (field: string) => `${plan.id}-${field}`;
  return (
    <form onSubmit={save} aria-label={`${plan.name} plan`} className="surface-card flex flex-col gap-4 p-5">
      <h2 className="card-title">{plan.name.charAt(0) + plan.name.slice(1).toLowerCase()}</h2>
      {plan.isDefault ? (
        <p className="text-sm text-ink-600">Always free. Providers start here and return here when a paid plan ends.</p>
      ) : (
        <div>
          <label htmlFor={id('price')} className="label">Price per month ({plan.currency})</label>
          <input id={id('price')} type="number" inputMode="numeric" required min={1} max={1000000} step={1} value={price} onChange={(event) => setPrice(event.target.value)} className="w-full" />
        </div>
      )}
      <div className="grid grid-cols-3 gap-2">
        {LIMITS.map(({ key, label }) => (
          <div key={key}>
            <label htmlFor={id(key)} className="label">{label}</label>
            <input id={id(key)} type="number" inputMode="numeric" min={0} step={1} placeholder="No limit" value={limits[key]} onChange={(event) => setLimits((all) => ({ ...all, [key]: event.target.value }))} className="w-full" />
          </div>
        ))}
      </div>
      <fieldset className="space-y-1 border-t border-ink-200 pt-3">
        <legend className="sr-only">What this plan allows</legend>
        {(plan.rules ?? []).map((rule) => (
          <div key={rule.key} className="flex min-h-11 items-center justify-between gap-3">
            <label htmlFor={id(rule.key)} className="text-sm text-ink-800">{ruleLabel(rule.key, plan.workspaceType)}</label>
            {rule.kind === 'switch' ? (
              <input id={id(rule.key)} type="checkbox" checked={!!rules[rule.key]} onChange={(event) => setRules((all) => ({ ...all, [rule.key]: event.target.checked }))} />
            ) : (
              <input id={id(rule.key)} type="number" inputMode="numeric" min={0} step={1} placeholder="No limit" value={String(rules[rule.key] ?? '')} onChange={(event) => setRules((all) => ({ ...all, [rule.key]: event.target.value }))} className="!w-24 shrink-0" />
            )}
          </div>
        ))}
      </fieldset>
      <p className="text-sm text-ink-600">Leave a limit empty for no limit. 0 turns it off. Nobody loses what they already have; they only cannot add more.</p>
      {!plan.isDefault && (
        <label className="flex min-h-11 items-center gap-2 text-sm text-ink-700">
          <input type="checkbox" checked={offered} onChange={(event) => setOffered(event.target.checked)} />
          Providers can choose this plan
        </label>
      )}
      <button type="submit" disabled={saving} className="btn-primary mt-auto">{saving ? 'Saving…' : `Save ${plan.name.toLowerCase()} plan`}</button>
      {result && <p role={result.ok ? 'status' : 'alert'} className={`text-sm ${result.ok ? 'text-success-600' : 'text-danger-600'}`}>{result.text}</p>}
    </form>
  );
}
