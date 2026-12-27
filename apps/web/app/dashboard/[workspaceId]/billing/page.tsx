'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Check, Minus } from 'lucide-react';
import { subscriptionsApi, type PlanRule } from '@/lib/api';
import { businessApi } from '@/lib/business-api';
import { madeFor, nextStep, pricePerDay, reasonsFor } from '@/lib/plan-reasons';
import { ruleLabel } from '@/lib/plan-rules';
import { planName, ReasonList, usePlanText } from '@/components/plan-reasons';
import { LoadingBlock, PageHeader, Panel, ErrorState } from '@/components/ui/page';
import { useI18n } from '@/components/locale-provider';
import { formatCurrency } from '@/lib/format';
import { SUPPORT_EMAIL, SUPPORT_PHONE } from '@/lib/seo';

const FEATURE_WORDS: Record<string, [string, string]> = {
  max_active_services: ['service', 'services'],
  max_portfolio_images: ['photo of your work', 'photos of your work'],
  max_portfolio_videos: ['video of your work', 'videos of your work'],
};

function planFeature(key: string, value: number, tr: (text: string) => string) {
  const words = FEATURE_WORDS[key];
  if (!words) return `${key.replaceAll('_', ' ')}: ${value}`;
  return value === 0 ? tr(`No ${words[1]}`) : `${tr('Up to')} ${value} ${tr(value === 1 ? words[0] : words[1])}`;
}

/** The reasons shown at once; everything else is one press away. */
const SHOWN = 5;

const PAYMENT_LABEL: Record<string, string> = { PENDING: 'Waiting', SUCCEEDED: 'Paid', FAILED: 'Not paid' };

export default function BillingPage() {
  const { translateMessage: tr, formats } = useI18n();
  const say = usePlanText();
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const [full, setFull] = useState<{ key: string; label: string }[]>([]);
  const [subscription, setSubscription] = useState<any>(null);
  const [usage, setUsage] = useState<any>(null);
  const [plans, setPlans] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [canPayOnline, setCanPayOnline] = useState(true);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [startingPlan, setStartingPlan] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const [mine, used, history, availability] = await Promise.all([
        subscriptionsApi.me(),
        subscriptionsApi.usage(),
        subscriptionsApi.paymentHistory(),
        subscriptionsApi.paymentAvailability(),
      ]);
      // Only this kind of business's plans: the API refuses any other.
      const offered = await subscriptionsApi.plans(used.plan.workspaceType);
      setSubscription(mine);
      setUsage(used);
      setPayments(history);
      setCanPayOnline(availability.enabled);
      setPlans([...offered].sort((a, b) => Number(a.price) - Number(b.price)));
      // What is used up only adds a hint, so the page does not depend on it.
      const limits = await businessApi.rules(workspaceId).catch(() => null);
      const usedUp = [
        { key: 'max_active_services', label: 'Services', used: used.publishedServices, limit: used.maxActiveServices },
        { key: 'max_portfolio_images', label: 'Photos', used: used.portfolioImages, limit: used.maxPortfolioImages },
        ...(limits?.rules ?? [])
          // Branches and logins start at one for everybody: that is not "full" yet.
          .filter((rule) => rule.kind === 'limit' && (rule.limit ?? 0) > 1)
          .map((rule) => ({ key: rule.key as string, label: ruleLabel(rule.key, used.plan.workspaceType), used: rule.used ?? 0, limit: rule.limit })),
      ];
      setFull(usedUp.filter((item) => item.limit != null && item.limit > 0 && item.used >= item.limit));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);
  useEffect(() => void load(), [load]);

  async function pay(planId: string) {
    setCheckoutError(null);
    setStartingPlan(planId);
    try {
      const { checkoutUrl } = await subscriptionsApi.initializePayment(planId);
      window.location.assign(checkoutUrl);
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : tr('Could not start the payment. Try again.'));
      setStartingPlan(null);
    }
  }

  if (loading) return <main className="page-narrow py-6 md:py-10"><LoadingBlock label={tr('Loading…')} /></main>;

  if (failed) {
    return (
      <main className="page-narrow py-6 md:py-10">
        <ErrorState title="We could not load your plan." onRetry={() => void load()} />
      </main>
    );
  }

  const current = subscription?.plan ?? usage?.plan;
  const paid = Number(current?.price ?? 0) > 0;
  const limit = usage?.maxActiveServices;
  // The list carries what each plan allows; the plan on the account may not.
  const currentInList = plans.find((plan) => plan.id === current?.id) ?? plans[0];
  const step = currentInList ? nextStep(plans, currentInList, full.map((item) => item.key)) : undefined;
  const askFor = (plan: any) =>
    `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`${tr('Ask for this plan')}: ${tr(planName(plan.name))} (${plan.workspaceType})`)}`;

  return (
    <main className="page-workspace space-y-6 py-6 md:py-8">
      <PageHeader
        title={tr('Plan & billing')}
        description={tr('Your plan sets what you can use here. You always receive every request, and clients pay you directly.')}
      />

      <div className="rounded-lg bg-home-mist p-5 text-ink-800">
        <p className="text-lg font-semibold text-ink-950">
          {tr('Your plan')}: {tr(planName(current?.name))}
        </p>
        <p className="mt-1 text-sm">
          {limit == null ? usage?.publishedServices : `${usage.publishedServices} / ${limit}`} {tr('services used on your plan')}
        </p>
        {full.length > 0 && <p className="mt-1 text-sm font-medium">{say('fullNow', { things: full.map((item) => tr(item.label)).join(', ') })}</p>}
        <p className="mt-1 text-sm">{say('noCut')}</p>
        {paid && subscription?.endDate && (
          <p className="mt-1 text-sm">
            {tr('Paid until')} {formats.date(subscription.endDate)}. {tr('After that you return to the Free plan unless you renew.')}
          </p>
        )}
      </div>

      {checkoutError && <div className="alert alert-error" role="alert">{checkoutError}</div>}
      {!canPayOnline && (
        <div className="alert alert-info">
          <span>
            {tr('Online payment is not available yet. To change your plan, contact us:')}{' '}
            <a className="text-link" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
            {SUPPORT_PHONE && (
              <> <a className="text-link" href={`tel:${SUPPORT_PHONE.replace(/\s+/g, '')}`}>{SUPPORT_PHONE}</a></>
            )}
          </span>
        </div>
      )}

      <ul className="grid items-start gap-4 lg:grid-cols-3">
        {plans.map((plan, index) => {
          const isCurrent = plan.id === current?.id;
          const isFree = Number(plan.price) === 0;
          const isStep = plan.id === step?.id;
          const reasons = index > 0 ? reasonsFor(plan, plans[index - 1]) : [];
          const forWhom = madeFor(plan);
          const everything = (
            <ul className="space-y-2 text-sm text-ink-700">
                {(plan.entitlements as any[])
                  ?.filter((item) => item.numericValue != null && !(plan.rules as PlanRule[] | undefined)?.some((rule) => rule.key === item.featureKey))
                  .map((item) => (
                    <li key={item.id} className="flex gap-2">
                      {item.numericValue === 0 ? (
                        <Minus className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" aria-hidden="true" />
                      ) : (
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-success-600" aria-hidden="true" />
                      )}
                      {planFeature(item.featureKey, item.numericValue, tr)}
                    </li>
                  ))}
                {(plan.rules as PlanRule[] | undefined)?.map((rule) => {
                  const Icon = rule.allowed ? Check : Minus;
                  return (
                    <li key={rule.key} className={`flex gap-2 ${rule.allowed ? '' : 'text-ink-500'}`}>
                      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${rule.allowed ? 'text-success-600' : 'text-ink-400'}`} aria-hidden="true" />
                      <span>
                        {!rule.allowed && <span className="sr-only">{tr('Not included')}: </span>}
                        {tr(ruleLabel(rule.key, plan.workspaceType))}
                        {rule.kind === 'limit' && rule.allowed && <>: <strong className="tabular font-semibold text-ink-900">{rule.limit ?? tr('No limit')}</strong></>}
                      </span>
                    </li>
                  );
                })}
              </ul>
          );
          return (
            <li key={plan.id} className={`surface-card p-5 ${isCurrent ? 'ring-2 ring-brand-700' : isStep ? 'ring-2 ring-sun' : ''}`}>
              {isStep && <p className="badge badge-success mb-3">{say('next')}</p>}
              <h2 className="font-semibold text-ink-950">{tr(planName(plan.name))}</h2>
              {forWhom && <p className="text-sm text-ink-700">{say(forWhom)}</p>}
              <p className="mt-2 font-display text-2xl font-bold text-ink-950">
                {isFree ? formatCurrency(0, plan.currency) : formatCurrency(plan.price, plan.currency)}
                {!isFree && <span className="ml-1 whitespace-nowrap font-sans text-sm font-medium text-ink-600">{`/ ${tr('month')}`}</span>}
              </p>
              {!isFree && plan.billingInterval === 'MONTHLY' && (
                <p className="text-sm text-ink-600">{say('day', { price: formatCurrency(pricePerDay(plan.price), plan.currency) })}</p>
              )}
              {isCurrent && !isFree && canPayOnline ? (
                <button type="button" disabled={!!startingPlan} onClick={() => void pay(plan.id)} className="btn-secondary mt-5 w-full">
                  {tr('Renew for a month')}
                </button>
              ) : isCurrent ? (
                <p className="mt-5 text-sm font-semibold text-brand-700">{tr('This is your plan')}</p>
              ) : !isFree && canPayOnline ? (
                <button type="button" disabled={!!startingPlan} onClick={() => void pay(plan.id)} className="btn-primary mt-5 w-full">
                  {startingPlan === plan.id ? tr('Opening payment…') : tr('Choose this plan')}
                </button>
              ) : !isFree ? (
                <a href={askFor(plan)} className="btn-primary mt-5 w-full">{say('ask')}</a>
              ) : null}
              {reasons.length > 0 ? (
                <>
                  <p className="mb-3.5 mt-5 border-t border-ink-200 pt-4 text-sm font-medium text-ink-700">
                    {say('plus', { plan: tr(planName(plans[index - 1].name)) })}
                  </p>
                  <ReasonList reasons={reasons.slice(0, SHOWN)} />
                  <details className="mt-5 border-t border-ink-200 pt-3">
                    <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-brand-700">{say('all')}</summary>
                    <div className="pt-2">{everything}</div>
                  </details>
                </>
              ) : (
                <div className="mt-5 border-t border-ink-200 pt-4">{everything}</div>
              )}
            </li>
          );
        })}
      </ul>

      {payments.length > 0 && (
        <Panel title={tr('Payments')} bodyClassName="p-0">
          <ul className="divide-y divide-ink-200">
            {payments.map((payment) => (
              <li key={payment.id} className="flex items-center justify-between gap-4 px-5 py-3.5 text-sm">
                <span>
                  <span className="block font-semibold text-ink-900">{tr(planName(payment.plan?.name))}</span>
                  <span className="text-ink-600">{formats.date(payment.createdAt)}</span>
                </span>
                <span className="text-right">
                  <span className="block font-semibold text-ink-900">{formatCurrency(payment.amount, payment.currency)}</span>
                  <span className="text-ink-600">{tr(PAYMENT_LABEL[payment.paymentStatus] ?? payment.paymentStatus)}</span>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </main>
  );
}
