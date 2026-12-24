'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Check } from 'lucide-react';
import { subscriptionsApi } from '@/lib/api';
import { LoadingBlock, PageHeader, Panel } from '@/components/ui/page';
import { useI18n } from '@/components/locale-provider';
import { formatCurrency } from '@/lib/format';
import { SUPPORT_EMAIL, SUPPORT_PHONE } from '@/lib/seo';

const FEATURE_WORDS: Record<string, [string, string]> = {
  max_active_services: ['service', 'services'],
  max_portfolio_images: ['photo of your work', 'photos of your work'],
  max_portfolio_videos: ['video of your work', 'videos of your work'],
};

function planFeature(key: string, value: number) {
  const words = FEATURE_WORDS[key];
  if (!words) return `${key.replaceAll('_', ' ')}: ${value}`;
  return value === 0 ? `No ${words[1]}` : `Up to ${value} ${value === 1 ? words[0] : words[1]}`;
}

const PAYMENT_LABEL: Record<string, string> = { PENDING: 'Waiting', SUCCEEDED: 'Paid', FAILED: 'Not paid' };

export default function BillingPage() {
  const { translateMessage: tr, formats } = useI18n();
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
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);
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

  if (loading) return <main className="page-narrow py-8"><LoadingBlock label={tr('Loading…')} /></main>;

  if (failed) {
    return (
      <main className="page-narrow py-8">
        <div className="alert alert-error" role="alert">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="flex-1">{tr('We could not load your plan.')}</span>
          <button type="button" className="btn-secondary btn-sm" onClick={() => void load()}>{tr('Try again')}</button>
        </div>
      </main>
    );
  }

  const current = subscription?.plan ?? usage?.plan;
  const paid = Number(current?.price ?? 0) > 0;
  const limit = usage?.maxActiveServices;

  return (
    <main className="page-narrow space-y-6 py-6 md:py-8">
      <PageHeader
        title={tr('Plan & billing')}
        description={tr('Your plan sets how many services you can offer. Clients pay you directly for jobs.')}
      />

      <div className="rounded-2xl bg-home-mist p-5 text-ink-800">
        <p className="text-lg font-bold text-ink-950">
          {tr('Your plan')}: {tr(planName(current?.name))}
        </p>
        <p className="mt-1 text-sm">
          {limit == null ? usage?.publishedServices : `${usage.publishedServices} / ${limit}`} {tr('services used on your plan')}
        </p>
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
              <> · <a className="text-link" href={`tel:${SUPPORT_PHONE.replace(/\s+/g, '')}`}>{SUPPORT_PHONE}</a></>
            )}
          </span>
        </div>
      )}

      <ul className="grid gap-4 md:grid-cols-3">
        {plans.map((plan) => {
          const isCurrent = plan.id === current?.id;
          const isFree = Number(plan.price) === 0;
          return (
            <li key={plan.id} className={`surface-card flex flex-col p-5 ${isCurrent ? 'ring-2 ring-brand-700' : ''}`}>
              <h2 className="font-bold text-ink-950">{tr(planName(plan.name))}</h2>
              <p className="mt-1 font-display text-2xl font-extrabold text-ink-950">
                {isFree ? tr('Free') : formatCurrency(plan.price, plan.currency)}
                {!isFree && <span className="ml-1 font-sans text-sm font-medium text-ink-500">/ {tr('month')}</span>}
              </p>
              <ul className="mt-4 flex-1 space-y-2 text-sm text-ink-700">
                {(plan.entitlements as any[])
                  ?.filter((item) => item.numericValue != null)
                  .map((item) => (
                    <li key={item.id} className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-success-600" aria-hidden="true" />
                      {planFeature(item.featureKey, item.numericValue)}
                    </li>
                  ))}
              </ul>
              {isCurrent && !isFree && canPayOnline ? (
                <button type="button" disabled={!!startingPlan} onClick={() => void pay(plan.id)} className="btn-secondary mt-5">
                  {tr('Renew for a month')}
                </button>
              ) : isCurrent ? (
                <p className="mt-5 text-sm font-semibold text-brand-700">{tr('This is your plan')}</p>
              ) : !isFree && canPayOnline ? (
                <button type="button" disabled={!!startingPlan} onClick={() => void pay(plan.id)} className="btn-primary mt-5">
                  {startingPlan === plan.id ? tr('Opening payment…') : tr('Choose this plan')}
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>

      {payments.length > 0 && (
        <Panel title={tr('Payments')} bodyClassName="p-0">
          <ul className="divide-y divide-ink-100">
            {payments.map((payment) => (
              <li key={payment.id} className="flex items-center justify-between gap-4 px-5 py-3.5 text-sm">
                <span>
                  <span className="block font-semibold text-ink-900">{tr(planName(payment.plan?.name))}</span>
                  <span className="text-ink-500">{formats.date(payment.createdAt)}</span>
                </span>
                <span className="text-right">
                  <span className="block font-semibold text-ink-900">{formatCurrency(payment.amount, payment.currency)}</span>
                  <span className="text-ink-500">{tr(PAYMENT_LABEL[payment.paymentStatus] ?? payment.paymentStatus)}</span>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </main>
  );
}

/** Plans are stored in capitals ("STANDARD"). */
function planName(name?: string) {
  return name ? name.charAt(0) + name.slice(1).toLowerCase() : 'Free';
}
