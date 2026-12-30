'use client';

import { useId, useState } from 'react';
import { useI18n } from '@/components/locale-provider';
import { ChatSheet } from '@/components/chat/chat-sheet';
import { useMoneyLabel } from '@/components/pricing';
import { FieldLabel } from '@/components/ui/field-label';
import { ApiError, messagingApi } from '@/lib/api';

export interface HireQuestion {
  step: 'ASK' | 'WAIT' | 'CONFIRM';
  price?: string | number | null;
  currency?: string;
  doneOn?: string | null;
}

/** Talked here but not booked here: "did you hire this provider?", and the provider's yes or no. */
export function HireCheck({
  conversationId,
  hire,
  name,
  request,
  offered,
  onChanged,
}: {
  conversationId: string;
  hire: HireQuestion;
  name: string;
  request?: { createdAt?: string } | null;
  /** The provider's price that was never accepted. */
  offered?: string | number | null;
  onChanged: () => void;
}) {
  const { translateMessage: tr, formats } = useI18n();
  const money = useMoneyLabel();
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState('');
  const [day, setDay] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const priceId = useId();
  const dayId = useId();
  const say = (text: string) => tr(text).replace('{name}', name);

  async function run(work: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await work();
      setOpen(false);
      onChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (hire.step === 'WAIT') {
    return <p role="status" className="mt-2 shrink-0 rounded-lg bg-brand-50 px-4 py-3 text-md text-ink-900">{say('You said that {name} did the work. Waiting for them to confirm.')}</p>;
  }

  const asking = hire.step === 'ASK';
  const problem = error && <p role="alert" className="error-text mt-2">{tr(error)}</p>;
  return (
    <section className="mt-2 shrink-0 rounded-lg bg-brand-50 px-4 py-3" aria-labelledby={`${priceId}-title`}>
      <h2 id={`${priceId}-title`} className="text-md font-semibold text-ink-950">{say(asking ? 'Did you hire {name}?' : 'Did you work for {name}?')}</h2>
      <p className="text-md text-ink-700">
        {asking
          ? tr('If the work is done, say yes. Then you can leave a review.')
          : tr('The client says: {price}, on {day}.')
              .replace('{price}', money(hire.price, hire.currency))
              .replace('{day}', hire.doneOn ? formats.date(`${hire.doneOn.slice(0, 10)}T00:00:00`, { day: 'numeric', month: 'long', year: 'numeric' }) : '')}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          className="btn-primary"
          disabled={busy}
          onClick={() => {
            if (!asking) return void run(() => messagingApi.confirmHire(conversationId, true));
            if (!price && offered) setPrice(String(Number(offered)));
            setError(null);
            setOpen(true);
          }}
        >
          {tr(asking ? 'Yes, it is done' : 'Yes, this is right')}
        </button>
        <button
          type="button"
          className="btn-secondary"
          disabled={busy}
          onClick={() => void run(() => (asking ? messagingApi.answerHire(conversationId, { hired: false }) : messagingApi.confirmHire(conversationId, false)))}
        >
          {tr('No')}
        </button>
      </div>
      {!open && problem}
      {open && (
        <ChatSheet title={say('Did you hire {name}?')} onClose={() => setOpen(false)}>
          <form
            noValidate
            className="space-y-5"
            onSubmit={(event) => {
              event.preventDefault();
              if (!(Number(price) >= 1) || !day) return setError('Write the price and choose the day.');
              void run(() => messagingApi.answerHire(conversationId, { hired: true, price: Number(price), doneOn: day }));
            }}
          >
            <p className="hint">{say('{name} must confirm this. Then the job is saved and you can leave a review.')}</p>
            <div className="field">
              <FieldLabel htmlFor={priceId} label={tr('What did you pay? (RWF)')} required />
              <input id={priceId} type="number" min={1} inputMode="numeric" className="tabular font-semibold" value={price} onChange={(event) => setPrice(event.target.value)} />
            </div>
            <div className="field">
              <FieldLabel htmlFor={dayId} label={tr('When was the work done?')} required />
              <input
                id={dayId}
                type="date"
                min={request?.createdAt ? new Date(request.createdAt).toLocaleDateString('en-CA') : undefined}
                max={new Date().toLocaleDateString('en-CA')}
                value={day}
                onChange={(event) => setDay(event.target.value)}
              />
            </div>
            {problem}
            <button className="btn-primary btn-lg w-full" disabled={busy} aria-busy={busy}>{tr(busy ? 'Sending…' : 'Send')}</button>
          </form>
        </ChatSheet>
      )}
    </section>
  );
}
