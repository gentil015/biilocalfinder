'use client';

import Link from '@/components/link';
import { CalendarDays, CheckCircle2, MapPin, Wallet } from 'lucide-react';
import { use, useEffect, useState } from 'react';
import { useI18n } from '@/components/locale-provider';
import { EmptyState, LoadingBlock } from '@/components/ui/page';
import { ApiError, jobAlertsApi, type JobAlert } from '@/lib/api';

const WRONG_PRICE = 'Write a price in RWF, for example 45000.';

/** Opened from an SMS or WhatsApp message: a provider answers one job, without logging in. */
export default function JobAlertPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const { translateMessage: tr } = useI18n();
  const [job, setJob] = useState<JobAlert | null>(null);
  const [broken, setBroken] = useState<'link' | 'network' | null>(null);
  const [price, setPrice] = useState('');
  const [sent, setSent] = useState<number | null>(null);
  const [busy, setBusy] = useState<'accept' | 'decline' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stopped, setStopped] = useState(false);

  useEffect(() => {
    jobAlertsApi.open(token).then(setJob, (err) => setBroken(err instanceof ApiError && err.status === 404 ? 'link' : 'network'));
  }, [token]);

  async function answer(kind: 'accept' | 'decline') {
    const amount = Number(price);
    if (kind === 'accept' && !(amount >= 500)) return setError(WRONG_PRICE);
    setBusy(kind);
    setError(null);
    try {
      setJob(await (kind === 'accept' ? jobAlertsApi.accept(token, amount) : jobAlertsApi.decline(token)));
      if (kind === 'accept') setSent(amount);
      window.scrollTo(0, 0);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send. Try again.');
    } finally {
      setBusy(null);
    }
  }

  async function stop() {
    try {
      await jobAlertsApi.stop(token);
      setStopped(true);
    } catch {
      setError('Could not send. Try again.');
    }
  }

  if (broken) {
    return (
      <main className="page-narrow py-6 md:py-10">
        <EmptyState
          title={tr(broken === 'link' ? 'This link does not work' : 'Could not open this job')}
          body={tr(broken === 'link' ? 'Log in to see all your jobs.' : 'Check your internet and try again.')}
          action={broken === 'link'
            ? <Link href="/provider/requests" className="btn-primary">{tr('Open my requests')}</Link>
            : <button type="button" onClick={() => window.location.reload()} className="btn-primary">{tr('Try again')}</button>}
        />
      </main>
    );
  }
  if (!job) return <main className="page-narrow py-6 md:py-10"><LoadingBlock label={tr('Loading…')} /></main>;

  const money = (amount: number) => `${job.currency} ${amount.toLocaleString('en-US')}`;
  const budget = job.budgetMin && job.budgetMax ? `${money(job.budgetMin)} – ${money(job.budgetMax)}` : job.budgetMax ? money(job.budgetMax) : null;
  const facts = [
    { icon: MapPin, label: 'Place', value: job.area },
    ...(job.day ? [{ icon: CalendarDays, label: 'Day', value: [job.day.slice(0, 10).split('-').reverse().join('/'), job.time].filter(Boolean).join(', ') }] : []),
    ...(budget ? [{ icon: Wallet, label: 'Budget', value: budget }] : []),
  ];
  const inApp = <Link href={`/provider/requests/${job.requestId}`} className="btn-secondary">{tr('Open it in my account')}</Link>;
  const done = {
    PRICED: { title: 'Your price is sent', body: 'We tell you when the client answers.' },
    DECLINED: { title: 'You said no to this job', body: 'We took it off your list.' },
    CLOSED: { title: 'This job is no longer open', body: 'The client chose someone, or the time is over.' },
    OPEN: null,
  }[job.state];

  return (
    <main className="page-narrow py-6 md:py-10">
      {done && (
        <div className="mb-6 flex gap-3 rounded-3xl bg-ink-100 p-5" role="status">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-ink-950" aria-hidden="true" />
          <div>
            <h1 className="card-title">{tr(done.title)}{sent ? `: ${money(sent)}` : ''}</h1>
            <p className="body-text mt-0.5">{tr(done.body)}</p>
          </div>
        </div>
      )}
      <p className="text-sm font-semibold text-ink-600">{tr(job.state === 'OPEN' ? 'New job for you' : 'The job')}</p>
      {job.state === 'OPEN' ? <h1 className="page-title mt-1">{tr(job.service)}</h1> : <h2 className="section-title mt-1">{tr(job.service)}</h2>}
      <dl className="mt-5 space-y-3">
        {facts.map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex items-start gap-3">
            <Icon className="mt-0.5 h-5 w-5 shrink-0 text-ink-600" aria-hidden="true" />
            <div><dt className="text-sm text-ink-600">{tr(label)}</dt><dd className="text-md font-semibold text-ink-950">{value}</dd></div>
          </div>
        ))}
      </dl>
      <p className="mt-5 whitespace-pre-line break-words text-md text-ink-800">{job.description}</p>
      {job.photos > 0 && <p className="mt-2 text-sm text-ink-600">{tr('The client added photos. Log in to see them.')}</p>}

      {job.state === 'OPEN' ? (
        <form noValidate onSubmit={(event) => { event.preventDefault(); void answer('accept'); }} className="mt-6 rounded-3xl bg-ink-100 p-5 sm:p-6">
          <label className="label" htmlFor="price">{tr('Your price in RWF')}</label>
          <input
            id="price"
            inputMode="numeric"
            autoComplete="off"
            maxLength={11}
            placeholder="45,000"
            value={price ? Number(price).toLocaleString('en-US') : ''}
            onChange={(event) => { setPrice(event.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 8)); setError(null); }}
            aria-invalid={error === WRONG_PRICE}
            aria-describedby="price-help"
            className="mt-1.5 min-h-14 text-xl font-semibold"
          />
          <p id="price-help" className="mt-1.5 text-sm text-ink-600">{tr('The client sees this price and chooses. You can still talk about it after.')}</p>
          {error && <p className="alert alert-error mt-4" role="alert">{tr(error)}</p>}
          <button type="submit" disabled={!!busy} className="btn-primary mt-4 min-h-12 w-full">{tr(busy === 'accept' ? 'Sending…' : 'Accept and send my price')}</button>
          <button type="button" disabled={!!busy} onClick={() => void answer('decline')} className="btn-secondary mt-3 min-h-12 w-full">{tr(busy === 'decline' ? 'Sending…' : 'Decline')}</button>
        </form>
      ) : (
        error && <p className="alert alert-error mt-4" role="alert">{tr(error)}</p>
      )}
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        {inApp}
        {stopped
          ? <p className="text-sm text-ink-700" role="status">{tr('Stopped. You can turn it on again in your alert settings.')}</p>
          : <button type="button" onClick={() => void stop()} className="text-link min-h-11 text-left text-sm">{tr('Do not send me jobs by phone message')}</button>}
      </div>
    </main>
  );
}
