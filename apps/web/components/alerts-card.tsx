'use client';

import { useEffect, useState } from 'react';
import { BellRing } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { alertsState, turnOnAlerts } from '@/lib/push';

const LATER_KEY = 'bii-alerts-later';
const LATER_DAYS = 14;

function askedRecently() {
  try {
    return Date.now() - Number(window.localStorage.getItem(LATER_KEY)) < LATER_DAYS * 86_400_000;
  } catch {
    return false;
  }
}

/**
 * Offers alerts at a moment when they are useful, and says what for. The
 * browser asks its own question only after a tap here: a "no" there is final.
 */
export function AlertsCard({ title, body, className = '' }: { title: string; body: string; className?: string }) {
  const { translateMessage: tr } = useI18n();
  const [step, setStep] = useState<'hidden' | 'ask' | 'busy' | 'done' | 'failed'>('hidden');

  useEffect(() => {
    if (askedRecently()) return;
    alertsState().then((state) => state === 'off' && setStep('ask'), () => undefined);
  }, []);

  function later() {
    try {
      window.localStorage.setItem(LATER_KEY, String(Date.now()));
    } catch {
      // Without storage it asks again on the next visit.
    }
    setStep('hidden');
  }

  async function accept() {
    setStep('busy');
    try {
      if ((await turnOnAlerts()) === 'on') setStep('done');
      else later();
    } catch {
      setStep('failed');
    }
  }

  if (step === 'hidden') return null;
  if (step === 'done')
    return (
      <div className={`alert alert-success ${className}`} role="status">
        {tr('Alerts are on. We will tell you here, also when this page is closed.')}
      </div>
    );

  return (
    <section className={`surface-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center ${className}`}>
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sun text-home-night">
        <BellRing className="h-6 w-6" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="card-title">{title}</h2>
        <p className="mt-0.5 text-md text-ink-700">{body}</p>
        {step === 'failed' && <p className="mt-1 text-sm text-danger-700" role="alert">{tr('Could not change alerts. Try again.')}</p>}
      </div>
      <div className="flex shrink-0 gap-2">
        <button type="button" className="btn-primary flex-1" disabled={step === 'busy'} onClick={() => void accept()}>
          {tr(step === 'busy' ? 'Working…' : 'Turn on alerts')}
        </button>
        <button type="button" className="btn-secondary" onClick={later}>
          {tr('Not now')}
        </button>
      </div>
    </section>
  );
}
