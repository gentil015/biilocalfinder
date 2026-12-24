'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminApi, type PlanChanges, type SubscriptionPlan } from '@/lib/api';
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
      const saved = await adminApi.updatePlan(plan.id, changes);
      onSaved(saved);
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
      <p className="text-sm text-ink-600">Leave a limit empty for no limit.</p>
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
