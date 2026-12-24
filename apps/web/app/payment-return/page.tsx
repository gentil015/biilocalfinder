'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Clock, LoaderCircle, XCircle } from 'lucide-react';
import { subscriptionsApi } from '@/lib/api';
import { useI18n } from '@/components/locale-provider';

const CHECKS = 8;
const WAIT_MS = 2500;

type Result = 'checking' | 'paid' | 'failed' | 'waiting';

/**
 * Where the payment provider sends someone after checkout. Arriving here
 * proves nothing, so the page asks our API, which asks the payment provider.
 */
function PaymentReturn() {
  const paymentId = useSearchParams().get('payment');
  const { translateMessage: tr } = useI18n();
  const [result, setResult] = useState<Result>('checking');

  const check = useCallback(
    async (isCurrent: () => boolean) => {
      if (!paymentId) return setResult('waiting');
      setResult('checking');
      for (let attempt = 0; attempt < CHECKS && isCurrent(); attempt += 1) {
        const payment = await subscriptionsApi.paymentStatus(paymentId).catch(() => null);
        if (!isCurrent()) return;
        if (payment?.paymentStatus === 'SUCCEEDED') return setResult('paid');
        if (payment?.paymentStatus === 'FAILED') return setResult('failed');
        await new Promise((resolve) => setTimeout(resolve, WAIT_MS));
      }
      if (isCurrent()) setResult('waiting');
    },
    [paymentId],
  );

  useEffect(() => {
    let current = true;
    void check(() => current);
    return () => {
      current = false;
    };
  }, [check]);

  const view = {
    checking: { icon: LoaderCircle, title: 'Checking your payment…', body: 'This takes a few seconds. Please keep this page open.' },
    paid: { icon: CheckCircle2, title: 'Payment received', body: 'Your new plan is active.' },
    failed: { icon: XCircle, title: 'The payment did not go through', body: 'You have not been moved to a new plan. You can try again.' },
    waiting: { icon: Clock, title: 'We are still waiting for the payment', body: 'Your plan changes automatically as soon as the payment is confirmed.' },
  }[result];
  const Icon = view.icon;

  return (
    <main className="mx-auto flex w-full max-w-md flex-col items-center px-5 py-16 text-center" aria-live="polite">
      <Icon
        className={`h-12 w-12 ${result === 'checking' ? 'animate-spin text-brand-700' : result === 'paid' ? 'text-success-600' : result === 'failed' ? 'text-danger-600' : 'text-ink-500'}`}
        aria-hidden="true"
      />
      <h1 className="page-title mt-5">{tr(view.title)}</h1>
      <p className="mt-2 text-ink-600">{tr(view.body)}</p>
      {result !== 'checking' && (
        <div className="mt-6 flex w-full flex-col gap-2">
          {result === 'waiting' && paymentId && (
            <button type="button" className="btn-primary" onClick={() => void check(() => true)}>{tr('Check again')}</button>
          )}
          <Link href="/dashboard" className={result === 'waiting' ? 'btn-secondary' : 'btn-primary'}>{tr('Go to my business')}</Link>
        </div>
      )}
    </main>
  );
}

export default function PaymentReturnPage() {
  return (
    <Suspense fallback={null}>
      <PaymentReturn />
    </Suspense>
  );
}
