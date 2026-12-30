'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import Link from '@/components/link';
import { Lock } from 'lucide-react';
import { ApiError, getActiveWorkspaceRole, subscriptionsApi, type SubscriptionPlan } from '@/lib/api';
import { businessApi, type BusinessRules } from '@/lib/business-api';
import { ruleLabel, unlockedBy } from '@/lib/plan-rules';
import { formatCurrency } from '@/lib/format';
import { useI18n } from '@/components/locale-provider';
import { ErrorState, LoadingBlock } from '@/components/ui/page';

/** What this business may do on its plan. The API decides; this only shapes the page. */
export function useBusinessRules(workspaceId: string | null) {
  const [data, setData] = useState<BusinessRules | null>(null);
  const [failed, setFailed] = useState(false);
  const reload = useCallback(async () => {
    if (!workspaceId) return;
    setFailed(false);
    try {
      setData(await businessApi.rules(workspaceId));
    } catch {
      setFailed(true);
    }
  }, [workspaceId]);
  useEffect(() => void reload(), [reload]);

  const rule = (key: string) => data?.rules.find((item) => item.key === key);
  return {
    data,
    failed,
    reload,
    rule,
    can: (key: string) => rule(key)?.allowed ?? false,
    /** True when a limit is used up, so adding one more would be refused. */
    full: (key: string) => {
      const item = rule(key);
      return !!item && item.limit !== null && (item.used ?? 0) >= item.limit;
    },
  };
}
export type BusinessRulesState = ReturnType<typeof useBusinessRules>;

/** A feature the plan does not include: what it does, and what unlocks it. */
export function PlanLocked({ workspaceId, rules, feature, children }: { workspaceId: string; rules: BusinessRulesState; feature: string; children?: ReactNode }) {
  const { translateMessage: tr } = useI18n();
  const [plan, setPlan] = useState<SubscriptionPlan | null>(null);
  const type = rules.data?.type;
  useEffect(() => {
    if (!type) return;
    subscriptionsApi.plans(type).then((plans) => setPlan(unlockedBy(plans, feature) ?? null)).catch(() => undefined);
  }, [type, feature]);
  const owner = getActiveWorkspaceRole() === 'OWNER';
  return (
    <div className="surface-card p-5 sm:p-6">
      <Lock className="h-6 w-6 text-ink-500" aria-hidden="true" />
      <h2 className="card-title mt-3">{tr('Not in your plan yet')}</h2>
      <div className="body-text mt-1.5 max-w-xl">{children ?? tr(ruleLabel(feature, type))}</div>
      {plan && (
        <p className="mt-3 text-md text-ink-900">
          {tr('Included from the plan')} <strong>{tr(planTitle(plan.name))}</strong>, {formatCurrency(plan.price, plan.currency)} / {tr('month')}.
        </p>
      )}
      {owner ? (
        <Link href={`/dashboard/${workspaceId}/billing`} className="btn-primary mt-5">{tr('See the plans')}</Link>
      ) : (
        <p className="hint mt-4">{tr('Only the owner can change the plan.')}</p>
      )}
    </div>
  );
}

/** "2 of 3 used", with a way out when it is full. */
export function LimitLine({ workspaceId, rules, feature }: { workspaceId: string; rules: BusinessRulesState; feature: string }) {
  const { translateMessage: tr } = useI18n();
  const rule = rules.rule(feature);
  if (!rule || rule.limit === null) return null;
  const full = rules.full(feature);
  return (
    <p className={`text-sm ${full ? 'font-medium text-warning-700' : 'text-ink-600'}`}>
      {tr(ruleLabel(feature, rules.data?.type))}: <span className="tabular">{rule.used ?? 0} / {rule.limit}</span>
      {full && (
        <>
          {'. '}
          {tr('Your plan is full.')}{' '}
          <Link href={`/dashboard/${workspaceId}/billing`} className="text-link">{tr('See the plans')}</Link>
        </>
      )}
    </p>
  );
}

/** Loading, failed or not in the plan; otherwise the page itself. */
export function FeatureGate({ workspaceId, rules, feature, about, children }: { workspaceId: string; rules: BusinessRulesState; feature: string; about: string; children: ReactNode }) {
  const { translateMessage: tr } = useI18n();
  if (rules.failed) return <ErrorState title="We could not load this page." onRetry={() => void rules.reload()} />;
  if (!rules.data) return <LoadingBlock />;
  if (!rules.rule(feature)) return <p className="body-text">{tr('This page is not for your kind of business.')}</p>;
  if (!rules.can(feature)) return <PlanLocked workspaceId={workspaceId} rules={rules} feature={feature}>{tr(about)}</PlanLocked>;
  return <>{children}</>;
}

/** Runs one action, keeps its error, and blocks a second press while it works. */
export function useAction() {
  const { translateMessage: tr } = useI18n();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async (key: string, action: () => Promise<unknown>) => {
    setBusy(key);
    setError(null);
    try {
      await action();
      return true;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
      return false;
    } finally {
      setBusy(null);
    }
  }, []);
  const alert = error ? <div className="alert alert-error" role="alert">{tr(error)}</div> : null;
  return { busy, run, alert };
}

export function planTitle(name?: string | null) {
  return name ? name.charAt(0) + name.slice(1).toLowerCase() : 'Free';
}
