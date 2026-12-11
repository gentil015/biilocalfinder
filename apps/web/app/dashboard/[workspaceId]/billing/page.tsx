'use client';

import { useEffect, useState } from 'react';
import { Check, CreditCard, RefreshCcw, ArrowUpRight } from 'lucide-react';
import { subscriptionsApi } from '@/lib/api';
import { LoadingBlock, PageHeader, Panel } from '@/components/ui/page';
import { formatCurrency } from '@/lib/format';

export default function BillingPage({ params }: { params: { workspaceId: string } }) {
  void params;
  const [subscription, setSubscription] = useState<any>(null);
  const [usage, setUsage] = useState<any>(null);
  const [plans, setPlans] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      subscriptionsApi.me(),
      subscriptionsApi.usage(),
      subscriptionsApi.plans(),
      subscriptionsApi.paymentHistory(),
      subscriptionsApi.history(),
    ]).then(([sub, use, planRows, transactions, events]) => {
      setSubscription(sub);
      setUsage(use);
      setPlans(planRows);
      setPayments(transactions);
      setHistory(events);
    }).catch((err) => setError(err instanceof Error ? err.message : 'Could not load subscription data'))
      .finally(() => setLoading(false));
  }, []);

  async function initializePayment(planId: string) {
    setError('');
    try {
      const result = await subscriptionsApi.initializePayment(planId);
      if (result.checkoutUrl) window.location.assign(result.checkoutUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start checkout');
    }
  }

  if (loading) return <LoadingBlock label="Loading subscription…" />;

  const currentPlan = subscription?.plan;
  const remaining = usage?.remainingServiceSlots;
  const endDate = subscription?.endDate ? new Date(subscription.endDate) : null;

  return (
    <>
      <PageHeader
        eyebrow="Subscription"
        title="Plans and billing"
        description="Manage your provider plan, publishing capacity and payment history."
      />

      {error && <div className="alert alert-error mb-5">{error}</div>}

      {subscription && (
        <Panel className="mb-6" title="Current plan" description={`${subscription.status} subscription`}>
          <div className="grid gap-5 md:grid-cols-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-ink-500">Plan</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-brand-700">{currentPlan?.name}</p>
              <p className="mt-1 text-sm text-ink-600">
                {formatCurrency(Number(currentPlan?.price ?? 0), currentPlan?.currency ?? 'RWF', undefined, { maximumFractionDigits: 0 })}/month
              </p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-ink-500">Published services</p>
              <p className="mt-1 font-display text-2xl font-extrabold">{usage?.publishedServices ?? 0}/{usage?.maxActiveServices ?? '—'}</p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-ink-500">Remaining slots</p>
              <p className="mt-1 font-display text-2xl font-extrabold">{remaining ?? 'Unlimited'}</p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-ink-500">Expiration</p>
              <p className="mt-1 text-sm font-bold">{endDate ? endDate.toLocaleDateString() : 'Renews manually'}</p>
            </div>
          </div>
          {subscription.status === 'ACTIVE' && (
            <button
              type="button"
              className="btn-secondary btn-sm mt-5"
              onClick={() => subscriptionsApi.renew().then((result) => result.checkoutUrl && window.location.assign(result.checkoutUrl)).catch((err) => setError(err.message))}
            >
              <RefreshCcw className="h-4 w-4" /> Renew
            </button>
          )}
        </Panel>
      )}

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        {plans.map((plan) => {
          const isCurrent = plan.id === currentPlan?.id;
          return (
            <article key={plan.id} className={`surface-card p-5 ${isCurrent ? 'ring-2 ring-brand-600' : ''}`}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-ink-500">{plan.name}</p>
                  <p className="mt-2 font-display text-3xl font-extrabold">
                    {plan.currency} {Number(plan.price).toLocaleString()}
                  </p>
                  <p className="text-xs text-ink-500">per month</p>
                </div>
                {isCurrent && <span className="badge badge-success">Current plan</span>}
              </div>
              <ul className="mt-5 space-y-2 text-sm text-ink-700">
                {(plan.entitlements as any[])?.map((item) =>
                  item.numericValue != null ? (
                    <li key={item.id} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 text-success-600" /> {item.featureKey.replaceAll('_', ' ')}: {item.numericValue}</li>
                  ) : null,
                )}
              </ul>
              {!isCurrent && (
                <button
                  type="button"
                  className={Number(plan.price) > Number(currentPlan?.price ?? 0) ? 'btn-primary mt-5 w-full' : 'btn-secondary mt-5 w-full'}
                  onClick={() => initializePayment(plan.id)}
                >
                  {Number(plan.price) === 0 ? 'Switch to Free' : 'Choose plan'}
                  <ArrowUpRight className="h-4 w-4" />
                </button>
              )}
            </article>
          );
        })}
      </div>

      <Panel className="mb-6" title="Payment history" description="Secure transactions and checkout status">
        {payments.length === 0 ? (
          <p className="text-sm text-ink-500">No payments yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="border-b text-xs uppercase text-ink-500"><th className="py-3">Reference</th><th>Plan</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead>
              <tbody>
                {payments.map((payment) => (
                  <tr key={payment.id} className="border-b border-ink-100">
                    <td className="py-3 font-mono text-xs">{payment.merchantReference ?? payment.transactionReference ?? payment.id}</td>
                    <td>{payment.plan?.name}</td>
                    <td>{payment.currency} {Number(payment.amount).toLocaleString()}</td>
                    <td><span className="badge">{payment.paymentStatus}</span></td>
                    <td>{new Date(payment.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel title="Subscription history">
        {history.length === 0 ? (
          <p className="text-sm text-ink-500">No subscription changes yet.</p>
        ) : (
          <div className="space-y-3">
            {history.map((item) => (
              <div key={item.id} className="flex items-start gap-3 rounded-lg border border-ink-100 p-3">
                <CreditCard className="mt-0.5 h-4 w-4 text-brand-600" />
                <div><p className="text-sm font-bold">{item.action.replaceAll('_', ' ')}</p><p className="text-xs text-ink-500">{item.reason}</p></div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </>
  );
}
