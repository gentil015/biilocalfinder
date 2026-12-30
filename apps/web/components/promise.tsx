'use client';

import Link from '@/components/link';
import { ArrowRight, CalendarX2, CheckCircle2, ShieldCheck, UserX, Wrench } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useI18n, useLocalPath } from '@/components/locale-provider';
import { ProviderCard } from '@/components/provider-card';
import { ApiError, promiseApi, searchApi, type PromiseReason, type PromiseState, type ProviderSearchItem } from '@/lib/api';

const REASONS: Record<PromiseReason, string> = {
  NO_SHOW: 'The provider did not come',
  CANCELLED: 'The provider cancelled',
  BAD_WORK: 'The work is bad',
};

const WHEN = [
  { icon: UserX, title: REASONS.NO_SHOW, body: 'You waited on the day you agreed, and nobody came.' },
  { icon: CalendarX2, title: REASONS.CANCELLED, body: 'They took your job, then said no.' },
  { icon: Wrench, title: REASONS.BAD_WORK, body: 'It is not what you agreed, and the provider does not repair it.' },
];

const STEPS = [
  { title: 'Open your booking', body: 'Press “Ask for another provider” and say what happened.' },
  { title: 'We contact you', body: 'Our team reads it, asks the provider, then calls or writes to you.' },
  { title: 'You choose who comes next', body: 'We look for another provider. You see the price before you agree.' },
];

const RULES = [
  'It works for jobs you booked here: you accepted the price on BII LocalFinder.',
  'Tell us within 7 days after the job or the day you agreed.',
  'Our help is free. You pay the new provider their own price.',
  'We do not give money back, because you pay providers directly and not us.',
  'We try hard, but sometimes nobody is free on your day. Then we tell you.',
];

/** For the home page. */
export function PromiseBand() {
  const { translateMessage: tr } = useI18n();
  const to = useLocalPath();
  return (
    <section aria-labelledby="promise-heading" className="flex flex-col gap-5 rounded-3xl bg-sun p-6 text-home-night sm:flex-row sm:items-center sm:justify-between sm:p-8">
      <div className="flex gap-4">
        <ShieldCheck className="mt-1 h-8 w-8 shrink-0" aria-hidden="true" />
        <div>
          <h2 id="promise-heading" className="font-display text-h2 !text-home-night">{tr('The BII Promise')}</h2>
          <p className="mt-1 max-w-xl text-md">{tr('The provider did not come, or the work is bad? We help you find another one, for free.')}</p>
        </div>
      </div>
      <Link href={to('/promise')} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 font-semibold underline underline-offset-4">{tr('How the promise works')}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
    </section>
  );
}

export function PromiseView() {
  const { translateMessage: tr } = useI18n();
  return (
    <main className="page-narrow py-6 md:py-10">
      <header className="rounded-3xl bg-sun p-6 text-home-night sm:p-10">
        <ShieldCheck className="h-10 w-10" aria-hidden="true" />
        <h1 className="mt-4 font-display text-h1 !text-home-night">{tr('The BII Promise')}</h1>
        <p className="mt-2 max-w-xl text-lg">{tr('If a job you booked here goes wrong, you are not alone. We help you find another provider, for free.')}</p>
      </header>
      <section aria-labelledby="when-heading" className="mt-10">
        <h2 id="when-heading" className="section-title">{tr('When you can use it')}</h2>
        <ul className="mt-5 grid gap-6 sm:grid-cols-3">
          {WHEN.map(({ icon: Icon, title, body }) => (
            <li key={title}>
              <span className="flex h-12 w-12 items-center justify-center rounded-full border border-ink-200" aria-hidden="true"><Icon className="h-5 w-5 text-ink-950" /></span>
              <h3 className="card-title mt-3">{tr(title)}</h3>
              <p className="body-text mt-1">{tr(body)}</p>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="steps-heading" className="mt-10">
        <h2 id="steps-heading" className="section-title">{tr('What happens')}</h2>
        <ol className="mt-5 space-y-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex gap-4 rounded-3xl bg-ink-100 p-5">
              <span className="tabular flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-700 font-display text-lg font-bold text-white dark:text-home-night" aria-hidden="true">{index + 1}</span>
              <div><h3 className="card-title">{tr(step.title)}</h3><p className="body-text mt-1">{tr(step.body)}</p></div>
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="rules-heading" className="mt-10">
        <h2 id="rules-heading" className="section-title">{tr('Good to know')}</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-md text-ink-800">{RULES.map((rule) => <li key={rule}>{tr(rule)}</li>)}</ul>
      </section>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link href="/search" className="btn-primary">{tr('Find a provider')}</Link>
        <Link href="/bookings" className="btn-secondary">{tr('Open my bookings')}</Link>
      </div>
    </main>
  );
}

const ANSWER: Record<NonNullable<PromiseState['claim']>['status'], { title: string; body: string }> = {
  NEW: { title: 'We got your request', body: 'Our team reads it and contacts you by phone or email.' },
  WORKING: { title: 'We are working on it', body: 'We are looking for another provider for you.' },
  HELPED: { title: 'We helped you with this job', body: 'If something is still wrong, report a problem below.' },
  CLOSED: { title: 'This request is closed', body: 'If something is still wrong, report a problem below.' },
};

/** On a booking, for its client: shows only while the promise can be used, or was used. */
export function BookingPromise({ booking }: { booking: any }) {
  const { translateMessage: tr } = useI18n();
  const [state, setState] = useState<PromiseState | null>(null);
  const [reason, setReason] = useState<PromiseReason | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Without an answer the page still has "Report a problem".
  useEffect(() => {
    promiseApi.find(booking.id).then(setState, () => undefined);
  }, [booking.id, booking.status]);

  if (!state || (!state.claim && !state.reasons.length)) return null;

  if (state.claim) {
    const answer = ANSWER[state.claim.status];
    return (
      <div className="mb-6">
        <div className="flex gap-3 rounded-3xl bg-ink-100 p-5" role="status">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-ink-950" aria-hidden="true" />
          <div>
            <h3 className="card-title">{tr(answer.title)}</h3>
            <p className="body-text mt-0.5">{tr(answer.body)}</p>
          </div>
        </div>
        {['NEW', 'WORKING'].includes(state.claim.status) && <OtherProviders booking={booking} />}
      </div>
    );
  }

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!reason) return setError('Choose what happened.');
    setBusy(true);
    setError(null);
    try {
      setState(await promiseApi.ask(booking.id, { reason, note: note.trim() || undefined }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={send} noValidate className="mb-6 rounded-3xl bg-ink-100 p-5 sm:p-6">
      <h3 className="card-title flex items-center gap-2"><ShieldCheck className="h-5 w-5" aria-hidden="true" />{tr('The BII Promise')}</h3>
      <p className="body-text mt-1">{tr('We help you find another provider, for free.')} <Link href="/promise" className="text-link">{tr('How the promise works')}</Link></p>
      <fieldset className="mt-4">
        <legend className="label mb-2">{tr('What happened?')}</legend>
        <div className="flex flex-wrap gap-2">
          {state.reasons.map((item) => (
            <button key={item} type="button" aria-pressed={reason === item} onClick={() => { setReason(item); setError(null); }} className={reason === item ? 'chip-active' : 'chip-interactive'}>{tr(REASONS[item])}</button>
          ))}
        </div>
      </fieldset>
      {reason && (
        <label className="mt-4 block">
          <span className="label mb-1.5 block">{tr('Tell us more (if you want)')}</span>
          <textarea rows={3} maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} />
          {reason !== 'CANCELLED' && <span className="mt-1.5 block text-sm text-ink-600">{tr('We tell the provider that you asked for help. They do not see these words.')}</span>}
        </label>
      )}
      {error && <p className="alert alert-error mt-4" role="alert">{tr(error)}</p>}
      <button type="submit" disabled={busy} className="btn-primary mt-4 min-h-12 w-full sm:w-auto">{tr(busy ? 'Sending…' : 'Ask for another provider')}</button>
    </form>
  );
}

/** People who do the same work, for a client who does not want to wait for us. */
function OtherProviders({ booking }: { booking: any }) {
  const { translateMessage: tr } = useI18n();
  const [others, setOthers] = useState<ProviderSearchItem[]>([]);
  const request = booking.serviceRequest;
  useEffect(() => {
    if (!request?.serviceId) return;
    searchApi.providers({ serviceId: request.serviceId, limit: 4 }).then(
      (found) => setOthers(found.items.filter((item) => item.id !== booking.provider?.id).slice(0, 3)),
      () => undefined,
    );
  }, [request?.serviceId, booking.provider?.id]);
  if (!others.length) return null;
  const ask = new URLSearchParams({ serviceId: request.serviceId, description: request.description ?? '', locationNote: request.locationNote ?? '' });
  return (
    <div className="mt-5">
      <h3 className="card-title">{tr('You can also ask one of these now')}</h3>
      <ul className="mt-3 space-y-4">
        {others.map((provider) => (
          <li key={provider.id}>
            <ProviderCard provider={provider} shape="row" />
            <Link href={`/requests/new?providerId=${provider.id}&${ask}`} className="btn-secondary btn-sm mt-2">{tr('Ask for a price')}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
